---
title: Connect an AI agent
summary: Let Claude Code, Codex or Cursor read a running backend over MCP.
screen: [connect]
keywords: [mcp, ai, agent, agents page, undo, activity, claude, codex, cursor, token, stdio, profile, permissions, snapshot, openapi, handler, records, users, runner, network]
level: advanced
questions: [How do I let Claude or Cursor edit my mocks?]
---
# Connect an AI agent over MCP

An AI coding agent can talk to your backend through the Model Context Protocol (MCP). It sees the same live backend as the app, so it can check your routes.

1. In the desktop app, start the backend and open **Agents** from **More**. The dashboard in a browser cannot do this.
2. If MCP is off, choose **Turn on MCP for …**.
3. Under **What agents may do**, pick **Read only**, **Standard** or **Full**. Standard can also make changes. Full can also delete, write handler code and call other hosts.
4. Under **Connect an agent**, pick your agent and choose **Copy for …**. Paste the setup where the line above it says.
5. Ask the agent to list your routes. The call shows under **Agent activity**.

**Add agent** gives one agent its own token, shown once. **Revoke** stops that agent only. **Connected** lists the agents that use the backend.

A snapshot is saved before each batch of changes, so you can undo the batch. Request logs reach the agent marked as data, with sign-in headers hidden.

Without the app, add the `mcp` command to your agent: `claude mcp add mockrain -- npx mockrain mcp`. It finds the backend that runs. If several run, add `--backend` and a name. If none runs, add the folder of the backend, and the command serves it.

To follow one change from start to end, see [Let an AI agent edit my mocks safely](./recipe-ai-agents.md).
