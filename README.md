# dsh-session-wipe

[中文](#中文) | [English](#english)

## 中文

DeepSeek Harness（DSH）插件：在侧边栏的会话菜单中加入“删除会话”，用来永久删除不再需要的会话。界面支持中文和英文。

### 安装

需要 DSH 0.4。

1. 在 DSH 中打开**插件** > **添加插件**。
2. 填入下面的地址并安装：

   ```text
   https://github.com/Xiaobukko/dsh-session-wipe
   ```

想固定在某个版本，可以改填[发布页](https://github.com/Xiaobukko/dsh-session-wipe/releases)中 `.tgz` 安装包的链接。

### 使用

1. 右键点击侧边栏中的会话，或打开它的“…”菜单，选择**删除会话**。
2. 在确认框中核对会话名称，点击**永久删除**。

已归档的会话也能这样删除：先用侧边栏的筛选把它们显示出来。如果删除的是正在查看的会话，界面会转到同一工作区的新会话。

### 会删除

- 会话的全部记录，以及它创建的子智能体会话。如果装有侧边对话插件，它的侧边对话也会一并删除。
- DSH 为它缓存的标题和各回合摘要，它的置顶和归档状态，以及发往它的定时提醒。

正在进行的回合和命令会先停止。忽略停止信号的命令大约 3 秒后被强制结束，这时删除会多等几秒。

### 不会删除

- 工作区中的文件。
- 从它分叉出去的会话，它们有自己的一份记录。
- 上传过的图片和附件。DSH 按内容共享存储它们，其他会话可能还在使用。
- 会话创建的 Git worktree。需要 DSH 清理 worktree 时，先归档会话，等清理完成后再删除。

DSH 的搜索索引文件中可能暂时残留已删除内容的碎片。它们搜不到，会随索引写入被覆盖。

### 删除失败时

会话会留在列表中，确认框会说明原因。处理后再点一次**永久删除**即可。

| 提示 | 处理 |
|---|---|
| 会话仍在停止 | 稍等片刻再试 |
| 另一个程序正在使用此会话 | 关闭打开了该会话的终端或其他 DSH 进程 |
| DSH 仍在使用此会话 | 先切换到其他会话，再重启 DSH 并重试。DSH 启动时会重新打开上次查看的会话，所以要先切换 |
| 部分记录未能删除 | 再试一次，剩余部分会继续删除。仍不成功时，检查 DSH 数据目录是否可写 |

### 实现说明

- [index.js](index.js)：Host 服务 `sessionDeletion`，对浏览器只开放 `delete(sessionId)`。删除由 DSH 的 `workspaceRegistry.deleteSession` 执行。
- [client.js](client.js)：菜单项与确认框。

DSH 0.4 的会话控制器不会在删除时释放界面打开过的会话，所以插件按标签 `agentLoop.scope(<id>)` 找到该会话的释放函数来补上这一步。这个标签不是公开接口：如果以后的版本改了它，已打开的会话会提示“DSH 仍在使用此会话”，不会误删。

插件是纯 JavaScript，没有构建步骤。

## English

A DeepSeek Harness (DSH) plugin that adds **Delete session** to the session menu in the sidebar, so you can permanently delete sessions you no longer need. The interface is available in Chinese and English.

### Install

Requires DSH 0.4.

1. In DSH, open **Plugins** > **Add plugin**.
2. Enter this address and install:

   ```text
   https://github.com/Xiaobukko/dsh-session-wipe
   ```

To stay on a fixed version, enter the link of a `.tgz` package from the [releases page](https://github.com/Xiaobukko/dsh-session-wipe/releases) instead.

### Use

1. Right-click a session in the sidebar, or open its “…” menu, and choose **Delete session**.
2. Check the session name in the dialog, then select **Delete permanently**.

Archived sessions can be deleted the same way: use the sidebar filter to show them first. If you delete the session you are viewing, DSH moves to a new session in the same workspace.

### What is deleted

- The session's entire history and the subagent sessions it created. If you use the side conversation plugin, its side conversations are deleted too.
- The title and turn summaries DSH cached for it, its pinned and archived state, and scheduled reminders sent to it.

Running turns and commands are stopped first. A command that ignores the stop signal is killed after about 3 seconds, so the deletion then takes a few seconds longer.

### What is kept

- Files in your workspace.
- Sessions forked from it. They have their own copy of the history.
- Uploaded images and attachments. DSH stores them by content, and other sessions may still use them.
- Git worktrees the session created. To have DSH clean them up, archive the session first and delete it once the cleanup has finished.

DSH's search index file may keep fragments of deleted text for a while. They cannot be found by searching and are overwritten as the index is updated.

### If a deletion fails

The session stays in the list, and the dialog explains why. Resolve the cause, then select **Delete permanently** again.

| Message | What to do |
|---|---|
| The session is still stopping | Wait a moment and try again |
| Another program is using this session | Close the terminal or other DSH process that has it open |
| DSH is still using this session | Switch to another session, restart DSH, then try again. Switch first, because DSH reopens the last viewed session when it starts |
| Some of the history could not be deleted | Try again to delete the rest. If it still fails, check that the DSH data directory is writable |

### How it works

- [index.js](index.js): the Host service `sessionDeletion`. It exposes only `delete(sessionId)` to the browser; DSH's own `workspaceRegistry.deleteSession` performs the deletion.
- [client.js](client.js): the menu item and the confirmation dialog.

In DSH 0.4, the session controller does not release sessions that were opened in the interface when they are deleted. The plugin adds this step by finding the session's release function through the label `agentLoop.scope(<id>)`. The label is not a public API: if a later version changes it, deleting an open session reports “DSH is still using this session”, and nothing is deleted by mistake.

The plugin is plain JavaScript with no build step.

## 许可证 / License

[MIT](LICENSE)
