---
title: Let an AI agent edit my mocks safely
summary: Give Claude Code, Codex or Cursor access to a backend and undo any batch of its changes.
screen: [connect]
keywords: [ai, agent, mcp, claude, codex, cursor, snapshot, undo, recipe]
level: advanced
questions: [How do I let an AI agent edit my mocks safely?, How do I undo what an agent changed?]
---
# Let an AI agent edit my mocks safely

1. In the desktop app, start the backend and open **Agents** from **More**. If several backends run, pick one under **Backend**.
2. If MCP is off, choose **Turn on MCP for …**.
3. Under **What agents may do**, keep **Read only** while the agent only has to look. Pick **Standard** to let it make changes. **Full** also lets it delete, write handler code and call other hosts.
4. Under **Connect an agent**, pick **Claude Code**, **Codex** or **Cursor** and choose **Copy for …**. Paste the setup where the line above it says. With **HTTP** the copy holds a token, so keep it out of the files you commit.
5. Ask the agent for the change, such as a new route or an error response.
6. Look at **Agent activity**. Every call of the agent shows there as it happens.
7. If a batch of changes is wrong, choose **Undo this change** or **Undo these … changes**, and confirm.

The backend goes back to how it was before that batch, also for what you changed since then. The app has no list of snapshots yet, but the agent can list and restore them.

One thing is not part of a snapshot: the response that the agent chose as the active one. Choose **Normal** in **Active response** to go back.

For the `mcp` command and more about each setting, see [Connect an AI agent](./ai-agents.md).
