---
title: "ADR-023: The Familiar workspace"
description: "The window follows the owner's Familiar design: a narrow bar of places, a tree of routes, a tab per open route"
---

- **Status:** accepted · 2026-12-25
- **Task:** T17.W1 to T17.W9
- **Supersedes:** the Studio 2 look and layout (T17.S0 to T17.S8)

## Context

The owner reviewed the Studio 2 app on 2026-12-23. Their main finding: a person who opens Mockrain has to learn its
layout before they can send one request. They drew a new workspace that works like the API clients people know, in
[`8-familiar.html`](../specs/backend-app-v2/designs/8-familiar.html), and asked for the app to follow it.

The design is a sample with eight routes. The app has more: tables, content, saved request collections, agents,
sharing, team roles. The owner decided that every place stays and gets the new look.

## Decision

**One bar for places.** An 80 px bar with an icon above each name: Routes, History, Traffic, Simulate, then Data,
Content and Requests, with More and Help at its foot. More holds the places used less often: Workspace, Agents, Share,
Settings, What's new and About. Quick open (⌘K) reaches all of them.

**The backend is named once, in the header.** Its name opens the list of backends and the Workspace. The pill beside it
says the state and the port, and starts, stops and restarts it.

**Routes work like an API client.** A tree of routes on the left, a tab for each open route, one line with the full
address and Send, the active response, the request, and the last response below. This ends the rule "one place and one
item at a time": routes open in tabs, and nothing else does.

**History and Traffic are different things.** History is what a person sent from Mockrain: from Requests, from a route
and draft tests. Traffic is every call the backend received, whoever sent it. Clearing Traffic keeps History.

**The app keeps its token names.** The `--md-*` names stay and take the design's colours, so screens that are not yet
rebuilt change with it and nothing is left half in the old look.

**The design check compares again at the end.** Every screen changes several times during this work. The first pull
request removes the picture baselines. Each pull request still shows its pictures. T17.W9 reviews every screen, takes
the baselines once and turns the comparison back on.

## Consequences

- Shortcuts, the menu, the palette, the tours, the guide and the picture scripts follow the new places.
- The window state saved by older versions is moved to the new one, and a test covers it.
- `yard/coverage.ts` stays the gate: a feature may move, and it may not disappear.

## Alternatives

Only the five places of the design file, with the rest merged into Settings, was offered to the owner and refused: it
hides Data and Content, which people use every day. Keeping Studio 2 and only changing its colours was refused too,
because the finding was about the layout.
