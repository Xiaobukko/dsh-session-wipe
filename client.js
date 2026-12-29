/**
 * Browser half: a "Delete session" item in the session menu, its confirmation dialog, and the call to the Host.
 */
window.__ModuleLoader__.load({
  id: 'delete-dsh-session',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'sessionDelete'
    const ENDPOINT = 'sessionDeletion/delete'

    const DICTIONARIES = {
      zh: {
        'menu.delete': '删除会话',
        'dialog.title': '永久删除此会话？',
        'dialog.history': '“{title}”及其子智能体会话的记录将被删除，无法恢复。',
        'dialog.effects': '仍在进行的任务和定时提醒会一并停止。工作区中的文件和上传过的附件会保留。',
        'dialog.untitled': '未命名',
        'dialog.confirm': '永久删除',
        'dialog.pending': '正在删除…',
        'dialog.cancel': '取消',
        'dialog.close': '关闭',
        'toast.deleted': '会话已删除',
        'error.session-deletion/still-stopping': '会话仍在停止，尚未删除。请稍后重试。',
        'error.session-deletion/in-use': '另一个程序正在使用此会话。请关闭该程序后重试。',
        'error.session-deletion/still-loaded': 'DSH 仍在使用此会话。请先切换到其他会话，再重启 DSH 并重试。',
        'error.session-deletion/unsupported': '当前的会话存储方式不支持删除。',
        'error.session-deletion/subagent': '子智能体会话只能随创建它的会话一起删除。',
        'error.session-deletion/incomplete': '部分记录未能删除。请重试。',
        'error.other': '未能删除会话，请重试。错误信息：{message}',
      },
      en: {
        'menu.delete': 'Delete session',
        'dialog.title': 'Permanently delete this session?',
        'dialog.history': 'The history of “{title}” and its subagent sessions will be deleted. This cannot be undone.',
        'dialog.effects': 'Work in progress and scheduled reminders will stop. Workspace files and uploaded attachments are kept.',
        'dialog.untitled': 'Untitled',
        'dialog.confirm': 'Delete permanently',
        'dialog.pending': 'Deleting…',
        'dialog.cancel': 'Cancel',
        'dialog.close': 'Close',
        'toast.deleted': 'Session deleted',
        'error.session-deletion/still-stopping': 'The session is still stopping and was not deleted. Try again in a moment.',
        'error.session-deletion/in-use': 'Another program is using this session. Close that program and try again.',
        'error.session-deletion/still-loaded': 'DSH is still using this session. Switch to another session, restart DSH, then try again.',
        'error.session-deletion/unsupported': 'The current session storage does not support deletion.',
        'error.session-deletion/subagent': 'A subagent session can only be deleted with the session that created it.',
        'error.session-deletion/incomplete': 'Some of the history could not be deleted. Try again.',
        'error.other': 'The session could not be deleted. Try again. Error: {message}',
      },
    }

    /** The Host validates the argument; the browser half of a Remote call only names the types. */
    const codec = typeSymbol => ({ mode: 'strict', typeSymbol, create: () => ({ parse: value => value }) })
    const REMOTE = {
      package: 'delete-dsh-session',
      descriptors: [{
        id: `delete-dsh-session#${ENDPOINT}`,
        service: 'sessionDeletion',
        namespace: 'sessionDeletion',
        method: 'delete',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'sessionId', wire: 'sessionId', source: 'json',
          codec: codec('@deepseek-ai/dsh-session/types#SessionId'),
        }],
        result: codec('delete-dsh-session#DeletedSessions'),
      }],
    }

    // Copied from the shared Modal and Button so the dialog matches the host's own confirmations.
    const CSS = `
.session-delete-root {
  pointer-events: auto;
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(24px, var(--dsh-frame-overlay-top, 24px)) 24px;
}
.session-delete-mask {
  position: absolute;
  inset: var(--dsh-frame-chrome-top, 0px) 0 0;
  backdrop-filter: var(--dsw-mask-blur, none);
}
.session-delete-mask::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--dsw-alias-bg-mask-1, rgb(0 0 0 / 40%));
  animation: session-delete-enter var(--ds-transition-duration, 200ms) var(--ds-ease-in-out, ease-in-out);
}
.session-delete-dialog {
  box-sizing: border-box;
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: min(380px, 100%);
  max-height: 100%;
  padding-bottom: 24px;
  overflow: auto;
  border-radius: var(--dsw-radius-panel, 20px);
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-elevation-prominent, 0 8px 32px rgb(0 0 0 / 24%));
  animation: session-delete-enter var(--ds-transition-duration, 200ms) var(--ds-ease-in-out, ease-in-out);
}
.session-delete-dialog:focus { outline: none; }
@keyframes session-delete-enter { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .session-delete-mask::after, .session-delete-dialog { animation: none; }
}
.session-delete-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 22px 24px 12px;
}
.session-delete-title {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0;
  font-size: 16px;
  line-height: 24px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
.session-delete-title svg {
  flex: none;
  margin-top: 3px;
  color: var(--dsw-alias-state-warn-primary);
}
.session-delete-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  cursor: pointer;
  color: var(--dsw-alias-label-secondary);
}
.session-delete-body {
  padding: 0 24px;
  font-size: 14px;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}
.session-delete-body p { margin: 0; }
.session-delete-body p + p { margin-top: 8px; color: var(--dsw-alias-label-secondary); }
.session-delete-failure {
  padding: 12px 24px 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-state-error-primary);
}
.session-delete-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 20px 24px 0;
}
.session-delete-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 14px;
  border: 0.5px solid transparent;
  border-radius: var(--dsw-radius-md, 12px);
  background: transparent;
  box-shadow: inset 0 0 0 var(--dsh-hairline-width, 0.5px) var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
  cursor: pointer;
  font-size: 14px;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
}
.session-delete-button:disabled, .session-delete-close:disabled { cursor: not-allowed; opacity: 0.4; }
.session-delete-danger { display: inline-grid; color: var(--dsw-alias-state-error-primary); }
.session-delete-danger[aria-disabled='true'] { cursor: default; color: var(--dsw-alias-label-secondary); }
.session-delete-label { grid-area: 1 / 1; justify-self: center; }
.session-delete-label-hidden { visibility: hidden; }
@media (hover: hover) {
  .session-delete-button:hover:not(:disabled, [aria-disabled='true']), .session-delete-close:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}
`

    const WarningIcon = () => h('svg', {
      width: 18, height: 18, viewBox: '0 0 18 18', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round',
      'aria-hidden': true,
    },
    h('circle', { cx: 9, cy: 9, r: 7 }),
    h('path', { d: 'M9 5.5v4' }),
    h('circle', { cx: 9, cy: 12.25, r: 0.75, fill: 'currentColor', stroke: 'none' }))

    const CloseIcon = () => h('svg', {
      width: 14, height: 14, viewBox: '0 0 14 14', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round',
      'aria-hidden': true,
    }, h('path', { d: 'M3 3l8 8M11 3l-8 8' }))

    /** Minimal `getSnapshot`/`subscribe` source; the renderer turns it into the dialog's `useRequest` hook. */
    function createSource(initial) {
      let value = initial
      const listeners = new Set()
      return {
        getSnapshot: () => value,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        set(next) {
          value = next
          for (const listener of [...listeners]) listener()
        },
      }
    }

    /**
     * Focus an element without its outline until the user navigates by keyboard, as the host's dialogs do: the theme
     * hides the outline while the attribute is present.
     */
    function focusQuietly(element) {
      const release = () => {
        element.removeAttribute('data-dsh-automatic-focus')
        element.removeEventListener('blur', release)
        element.removeEventListener('keydown', onKeyDown, true)
      }
      const onKeyDown = (event) => { if (/^(Tab|Arrow|Home|End)/.test(event.key)) release() }
      element.setAttribute('data-dsh-automatic-focus', '')
      element.addEventListener('blur', release)
      element.addEventListener('keydown', onKeyDown, true)
      element.focus()
      if (!element.matches(':focus')) release()
    }

    /** The `shell.overlay` entry: nothing until the menu item asks, then one dialog per requested session. */
    function DeleteDialog({ useRequest, useDocumentPortal, settle, deleteSession, t }) {
      const request = useRequest(pending => pending)
      const Portal = useDocumentPortal()
      if (request === null) return null
      return h(ConfirmForm, { key: request.sessionId, request, Portal, settle, deleteSession, t })
    }

    function ConfirmForm({ request, Portal, settle, deleteSession, t }) {
      const [deleting, setDeleting] = React.useState(false)
      const [failure, setFailure] = React.useState(null)
      const dialog = React.useRef(null)
      const cancel = React.useRef(null)
      const titleId = React.useId()
      const bodyId = React.useId()

      // Focus starts on Cancel, so a stray Enter never deletes. It returns to the control that had it, unless the
      // composer of a session opened in the meantime took it.
      React.useLayoutEffect(() => {
        const previous = document.activeElement
        const element = dialog.current
        focusQuietly(cancel.current)
        return () => {
          const active = document.activeElement
          if (active !== document.body && !element.contains(active)) return
          if (previous instanceof HTMLElement && previous.isConnected) focusQuietly(previous)
        }
      }, [])

      const close = () => { if (!deleting) settle() }
      // The button only looks disabled while the request runs: it keeps the focus, so a failed deletion can be retried
      // from the keyboard, and further presses are ignored here.
      const confirm = () => {
        if (deleting) return
        setDeleting(true)
        setFailure(null)
        deleteSession(request).then(settle, (error) => {
          setDeleting(false)
          setFailure(error.message)
        })
      }
      const onKeyDown = (event) => {
        if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return
        if (event.key === 'Escape' && !event.shiftKey) {
          event.preventDefault()
          if (!event.repeat) close()
          return
        }
        if (event.key !== 'Tab') return
        const controls = [...dialog.current.querySelectorAll('button:not(:disabled)')]
        const first = controls[0] ?? dialog.current
        const last = controls.at(-1) ?? dialog.current
        const active = document.activeElement
        const outside = active === dialog.current || !dialog.current.contains(active)
        if (outside || active === (event.shiftKey ? first : last)) {
          event.preventDefault()
          ;(event.shiftKey ? last : first).focus()
        }
      }
      // Both labels share one grid cell, so the button keeps its width when the label changes.
      const label = (key, shown) => h('span', {
        className: `session-delete-label${shown ? '' : ' session-delete-label-hidden'}`,
      }, t(key))

      return h(Portal, { onKeyDown },
        h('style', null, CSS),
        h('div', { className: 'session-delete-root', role: 'presentation' },
          h('div', { className: 'session-delete-mask', 'aria-hidden': true, onClick: close }),
          h('div', {
            ref: dialog, className: 'session-delete-dialog', tabIndex: -1,
            role: 'dialog', 'aria-modal': true, 'aria-labelledby': titleId, 'aria-describedby': bodyId,
          },
          h('div', { className: 'session-delete-header' },
            h('h2', { id: titleId, className: 'session-delete-title' }, h(WarningIcon), t('dialog.title')),
            h('button', {
              type: 'button', className: 'session-delete-close', 'aria-label': t('dialog.close'),
              disabled: deleting, onClick: close,
            }, h(CloseIcon))),
          h('div', { id: bodyId, className: 'session-delete-body' },
            h('p', null, t('dialog.history', { title: request.title || t('dialog.untitled') })),
            h('p', null, t('dialog.effects'))),
          failure !== null && h('div', { className: 'session-delete-failure', role: 'alert' }, failure),
          h('div', { className: 'session-delete-footer' },
            h('button', {
              ref: cancel, type: 'button', className: 'session-delete-button', disabled: deleting, onClick: close,
            }, t('dialog.cancel')),
            h('button', {
              type: 'button', className: 'session-delete-button session-delete-danger',
              'aria-disabled': deleting, onClick: confirm,
            }, label('dialog.confirm', !deleting), label('dialog.pending', deleting))))))
    }

    function register(ctx) {
      const t = ctx.locale.bind(NS)
      const request = createSource(null)

      const deleteSession = async ({ sessionId }) => {
        // Read before the call: the deleted session leaves its workspace.
        const workspaceId = ctx.workspaces.list.getSnapshot().items
          .find(workspace => workspace.sessionIds.includes(sessionId))?.workspaceId
        const result = await ctx.remote.sessionDeletion.delete(sessionId)
        if (!result.ok) {
          const { code, message } = result.error
          throw new Error(`error.${code}` in DICTIONARIES.en ? t(`error.${code}`) : t('error.other', { message }))
        }
        // The main view may show the session or one of its subagents. Open a new session in the same workspace before
        // the dialog closes, so the deleted conversation does not reappear behind it. DSH reports a refused creation.
        const shown = result.value.sessionIds
          .some(id => (ctx.sessions.retainInfo(id).getSnapshot().retainedBy.mainView ?? 0) > 0)
        if (shown && workspaceId === undefined) ctx.uiWorkspace.startSession()
        else if (shown) await ctx.uiWorkspace.openWorkspace(workspaceId).catch(() => {})
        ctx.contextMenus.notify(t('toast.deleted'), true)
      }

      ctx.effect(() => ctx.contextMenus.register({
        id: 'session-delete',
        target: 'session',
        // After the built-in Archive action (600), which the shared menu also renders below the other rows.
        order: 700,
        observe: ({ sessionId }) => [ctx.locale, ctx.remoteAccess.source('session', sessionId, ENDPOINT)],
        resolve: ({ sessionId }) => {
          if (!ctx.remoteAccess.source('session', sessionId, ENDPOINT).getSnapshot()) return []
          const session = ctx.sessions.list.getSnapshot().byId[sessionId]
          // The Host deletes a subagent session only together with the session that created it.
          if (session?.origin === 'subagent') return []
          return [{
            id: 'delete',
            label: t('menu.delete'),
            icon: { key: 'workspace.delete' },
            danger: true,
            separatorBefore: true,
            afterContent: true,
            // Not the menu's own title, which is the folder name for a session without one.
            run: () => { request.set({ sessionId, title: session?.title }) },
          }]
        },
      }), 'session-delete: menu item')

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'session-delete',
        locale: NS,
        inject: () => ({ hooks: { request }, settle: () => { request.set(null) }, deleteSession }),
      }, DeleteDialog))
    }

    return {
      inject: ['remote', 'locale'],
      async apply(ctx) {
        for (const [locale, dictionary] of Object.entries(DICTIONARIES)) {
          ctx.effect(() => ctx.locale.register(NS, locale, dictionary), `session-delete: ${locale} dictionary`)
        }
        await ctx.remote.$mount(REMOTE)
        ctx.inject([
          'remote:sessionDeletion', 'contextMenus', 'locale', 'remote', 'remoteAccess',
          'sessions', 'slots', 'uiWorkspace', 'workspaces',
        ], register)
      },
    }
  },
})
