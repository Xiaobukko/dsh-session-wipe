/**
 * Host half: the one operation behind the "Delete session" menu item.
 *
 * DSH's own `workspaceRegistry.deleteSession` performs the deletion: it stops the session's work, takes the write
 * locks, removes the stored history together with its subagent descendants, and updates the workspace registry.
 * This service adds what the 0.4 GUI composition does not provide:
 *
 * - a Remote endpoint the browser can call (`sessionDeletion/delete`);
 * - the release of a session that is loaded in this process, see {@link Deletions}, and its list row when the deletion
 *   then fails;
 * - the removal of the projection cache's record, which keeps the title and an excerpt of every turn as plain text;
 * - the list update for a session that was not loaded, which ends without a `session/disposed` event.
 */
import { symbols } from '@deepseek-ai/cordis'
import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'

/**
 * Attempts per deletion. The registry waits 3 seconds for a session to stop, which is also how long DSH lets a command
 * that ignores its stop signal run, so the first attempt can just miss it. An open page can also load the session
 * again between its release and its write lock.
 */
const MAX_ATTEMPTS = 3

/** Failures of `workspaceRegistry.deleteSession` by error name, as the codes the browser translates. */
const FAILURE_CODES = {
  WorkspaceSessionDeleteOriginError: 'session-deletion/subagent',
  WorkspaceSessionDeleteUnsupportedError: 'session-deletion/unsupported',
  WorkspaceSessionReleaseTimeoutError: 'session-deletion/still-stopping',
  WorkspaceSessionDeleteFailedError: 'session-deletion/incomplete',
}

/**
 * Find the teardown the agent loop registered for one Agent.
 *
 * It is the same memoized teardown `AgentHandle.dispose()` runs: cancel the turn, wait for the driver, unwind the
 * Agent's scope, close the write handle, and leave the registries. Cordis exposes effects by label only.
 * @returns the disposer, or undefined when this DSH version registers the Agent differently.
 */
function teardownOf(agent) {
  const label = `agentLoop.scope(${agent.id})`
  for (const dispose of agent.ctx.fiber.parent?.fiber?._disposables ?? []) {
    if (dispose[symbols.effect]?.label === label) return dispose
  }
  return undefined
}

/**
 * Runs deletions and answers the registry's events for them.
 *
 * `workspace/session-stop` asks every holder of a live Agent to release it. The Subagent runtime does, but the Session
 * Controller, which holds every session opened in the GUI, does not listen in DSH 0.4, so its write lock would make
 * each of those deletions fail. This class releases them, and only for deletions it started: archiving a session
 * dispatches the same event and keeps its behavior.
 */
class Deletions {
  #ctx
  /**
   * Deletions in flight by requested session id: the `result`, which a repeated request joins, and `released`, the
   * teardowns it waited for by session id.
   */
  #running = new Map()
  /** Started teardowns by Agent. A Cordis disposer runs once, so a later attempt waits for the first one. */
  #teardowns = new WeakMap()

  constructor(ctx) {
    this.#ctx = ctx
    ctx.on('workspace/session-stop', ({ sessionIds }) => this.#release(sessionIds))
    // Also reached by the members a partly failed deletion did remove.
    ctx.on('workspace/session-deleted', ({ sessionIds }) => {
      this.#announce(sessionIds)
      return this.#dropCache(sessionIds)
    })
  }

  delete(sessionId) {
    if (typeof sessionId !== 'string' || sessionId === '') {
      return Promise.reject(new RemoteError('gateway/bad-request', 'sessionId must be a non-empty string', {}))
    }
    let deletion = this.#running.get(sessionId)
    if (deletion === undefined) {
      deletion = { released: new Map() }
      this.#running.set(sessionId, deletion)
      deletion.result = this.#run(sessionId, deletion.released).finally(() => { this.#running.delete(sessionId) })
    }
    return deletion.result
  }

  async #run(sessionId, released) {
    try {
      const sessionIds = await this.#deleteHistory(sessionId)
      await this.#dropCache(sessionIds).catch((error) => {
        throw this.#failure(sessionId, 'session-deletion/incomplete', error)
      })
      return { sessionIds }
    } catch (error) {
      this.#restoreRows(released).catch((cause) => {
        this.#ctx.logger.warn(`session-delete: could not list "${sessionId}" again: ${String(cause)}`)
      })
      throw error
    }
  }

  async #deleteHistory(sessionId) {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return [...await this.#ctx.workspaceRegistry.deleteSession(sessionId)]
      } catch (error) {
        // Nothing is stored under this id: another window deleted it first, or it never held a message.
        if (error?.name === 'WorkspaceUnknownSessionError') {
          this.#announce([sessionId])
          return [sessionId]
        }
        if (error?.name === 'WorkspaceSessionReleaseTimeoutError' && attempt < MAX_ATTEMPTS) continue
        if (error?.name === 'SessionAlreadyOwnedError') {
          const loaded = this.#ctx.agents.get(error.sessionId) !== undefined
          if (loaded && attempt < MAX_ATTEMPTS) continue
          throw this.#failure(sessionId, loaded ? 'session-deletion/still-loaded' : 'session-deletion/in-use', error)
        }
        const code = FAILURE_CODES[error?.name]
        if (code === undefined) throw error
        throw this.#failure(sessionId, code, error)
      }
    }
  }

  #failure(sessionId, code, cause) {
    this.#ctx.logger.warn(`session-delete: "${sessionId}" was not deleted (${code}): ${String(cause)}`)
    return new RemoteError(code, cause.message, { sessionId }, { cause })
  }

  async #release(sessionIds) {
    const deletion = this.#running.get(sessionIds[0])
    if (deletion === undefined) return
    await Promise.all(sessionIds.map(async (id) => {
      const agent = this.#ctx.agents.get(id)
      if (agent === undefined || agent.session.header.origin === 'subagent') return
      if (!this.#teardowns.has(agent)) {
        const teardown = teardownOf(agent)
        if (teardown === undefined) {
          this.#ctx.logger.warn(`session-delete: found no teardown for the loaded session "${id}"`)
          return
        }
        this.#teardowns.set(agent, teardown())
      }
      deletion.released.set(id, this.#teardowns.get(agent))
      await this.#teardowns.get(agent)
    }))
  }

  /**
   * Releasing a session drops its row in every open window. After a failed deletion, list the sessions that are still
   * stored again, once the teardowns that outlived the deletion have dropped theirs.
   */
  async #restoreRows(released) {
    if (released.size === 0) return
    await Promise.allSettled(released.values())
    const list = await this.#ctx.get('sessionController')?.list({}, new AbortController().signal)
    for (const summary of list?.items ?? []) {
      if (!released.has(summary.sessionId)) continue
      // Asked right before the event, because a retry may have deleted the session while the list was read.
      const stored = await this.#ctx.get('sessionPersistence')?.stat(summary.sessionId)
      if (stored !== undefined) this.#ctx.emit('api-session/added', summary)
    }
  }

  /** Drop the rows in every open window; clients ignore an id they no longer list. */
  #announce(sessionIds) {
    for (const id of sessionIds) this.#ctx.emit('api-session/removed', id)
  }

  /** Runs on the cache's own write queue, after the checkpoint a released session writes last. */
  async #dropCache(sessionIds) {
    await this.#ctx.get('storageDomain')?.get('session_projcache')?.table('sessions').deleteMany(sessionIds)
  }
}

/** Marks collected from the decorator below; plain JavaScript has no decorator syntax to run them. */
const remoteMarks = []

/** `ctx.sessionDeletion`: permanent session deletion for the GUI. */
export default class SessionDeletion extends TypertRemoteService {
  static inject = ['agents', 'workspaceRegistry']

  constructor(ctx) {
    super(ctx, 'sessionDeletion')
    for (const mark of remoteMarks) mark.call(this)
    this.deletions = new Deletions(ctx)
  }

  /**
   * Permanently delete one session and the subagent sessions it created.
   * @param sessionId - the session to delete.
   * @returns `{ sessionIds }`, the deleted ids with the requested one first.
   * @throws RemoteError `session-deletion/*` when nothing, or not everything, was deleted.
   */
  delete(sessionId) {
    return this.deletions.delete(sessionId)
  }
}

Remote(SessionDeletion.prototype.delete, {
  kind: 'method',
  name: 'delete',
  static: false,
  private: false,
  addInitializer: (mark) => { remoteMarks.push(mark) },
})
