---
title: Tables and users
summary: Edit the records of a table, move them with JSON or CSV files, and add people who can sign in.
screen: [data]
keywords: [table, collection, records, record editor, fields, grid, json, csv, import, export, user, token]
level: basics
questions: [How do I edit a record?, How do I add a record?, How do I import records from a CSV file?, How do I get a token for a user?]
---
# Tables and users

**Data** lists the tables of the backend, then **Users and tokens**. In narrow windows the list moves above the records. Use arrows and Enter to open a table.

To change a record:

1. Choose a table. You see its records and the address that serves them.
2. Double-click a cell, or press ↵ on it, and type the new value.
3. Press ↵ or Tab to save it. Esc cancels. The notice has **Undo**.

To see a whole record, press ↵ on its id or double-click it. **Save** (⌘S) sends only the fields you changed, and **Revert** drops your edits. **New record** opens the same editor, empty.

To change many records, tick them, or use ⌘-click, ⇧-click or Space. The bar below the grid has **Set field…**, **Duplicate**, **Export …** and **Delete**. Deleting always asks first.

**New table** (+) makes a table. Its **Fields …** tab adds, changes and removes fields.

**Export** saves the table as JSON or CSV. **Import** shows the records of a file before it adds them. **Generate rows…**, in the ••• menu, adds 1 to 1000 made-up records.

To get a token for a user:

1. Open **Users and tokens** and choose **Issue token**.
2. Pick the user under **Sign in as**, choose **Issue token** and copy it.

Choose a user to open the row, with **Reset password…**, **Disable…**, **Sign out everywhere…** and **Delete…**. **Signed in now** shows who has a session.

Viewers can read everything here and change nothing.
