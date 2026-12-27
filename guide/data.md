---
title: Tables and users
summary: Edit the records of a table, move them with JSON or CSV files, and add people who can sign in.
screen: [data]
keywords: [table, collection, records, record editor, fields, grid, json, csv, import, export, user, token]
level: basics
questions: [How do I edit a record?, How do I add a record?, How do I import records from a CSV file?, How do I get a token for a user?]
---
# Tables and users

Data lists the tables of the backend, then Users and tokens. Choose a table to see its records, how many it holds and the address that serves it. The + button makes a new table. The Fields tab adds, changes and removes fields.

Double-click a cell, or press ↵ on it, to edit it. Tab saves and moves on, Esc cancels.

↵ on an id, or a double-click on it, opens the whole record beside the grid. Each field has a control for its type. Save (⌘S) sends only the changed fields and can be undone; Revert drops your edits. New record opens the same editor empty.

Select records with their checkboxes, ⌘-click, ⇧-click or Space. The bar below the grid can set one field on all of them, duplicate, export or delete them; deleting always asks first.

Export saves the table as JSON or CSV. Import shows a file's records first. ••• then Generate rows adds 1 to 1000 made-up records; the same seed repeats them.

Users and tokens lists the people who can sign in to your app. Choose one to open the row: Issue token, Reset password, Disable, Sign out everywhere and Delete. Signed in now shows who has a session.

Editing needs write access; viewers can read.
