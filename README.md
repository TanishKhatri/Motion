# Motion

A personal, browser-based workspace built with React, TypeScript, Express, Drizzle and PostgreSQL.

Current deployment: [https://motion-5x7w.onrender.com/](https://motion-5x7w.onrender.com/)

## Start locally

Use Node.js 24 or newer with npm. Run commands from the project root.

1. On a fresh checkout, run `npm run setup`.
2. Set `DATABASE_URL` in `backend/.env` to the Service URI from your Aiven PostgreSQL development service. Download the project CA certificate as `backend/ca.pem`. Both files are ignored by Git. See [Aiven’s Node.js connection guide](https://aiven.io/docs/products/postgresql/howto/connect-node).
3. Verify the target database and run `npm run db:migrate`. A fresh database runs all migrations in order. If upgrading another copy of the original shared workspace, assign owners to any existing pages before applying the page documents migration. It requires every page to have an owner.
4. Run `npm run dev:api` and `npm run dev:web` in separate terminals. Open the URL printed by Vite, usually http://localhost:5173.

Vite forwards relative `/api` requests to Express at `127.0.0.1:3000`. The health endpoint only checks Express. Both the API and Drizzle Kit use `backend/src/db/config.ts` to enforce TLS verification with the Aiven CA.

## Try the workspace

- Sign up with an email and an 8–256 character password. The editable **Getting started** page is private to your account.
- **Library** opens when no page is selected. Use the arrow to the left of a page to show or hide its subpages. Each row shows the top-level location, creation date and last edit. Search by name, filter by favorites or select a column heading to sort. Use **…** on a row to rename, move, duplicate or send a page to Trash.
- Use **New page**, enter a title and press Enter to write. Type `/` for block commands, including headings, checklists, tables, code and subpages. Select text for formatting or drag a block by its handle.
- On desktop, click **+** in the top bar to open the **New tab** dialog. Search for a page or create one. Open tabs appear first, including those that don't fit in the bar. **Ctrl-click** or **Cmd-click** a page to open it alongside your current page. Tabs survive a refresh in the same browser tab.
- On mobile, open the navigation drawer to switch pages, search or create a page. The header shows the current page title.
- Use the mobile editing bar above the keyboard. Tap **+** or type `/` to insert a block. Select text or tap **Aa** for formatting. Tap the six dots to move, indent, color or delete a block. The arrows next to the block type select neighboring blocks, including subpage links.
- Type `/page` to insert a subpage at the cursor. Use its **+** to insert a block below it, or type on the empty line at the end of the page. Deleting a subpage block moves the child page to Trash.
- Use **Ctrl+K** or **Cmd+K** to search titles and content. Star pages to add them to Favorites. The page menu lets you move, duplicate or trash a page. Duplicating copies the current document. Trashing a page hides its subpages until restored. Permanent deletion includes all descendants.
- Edits autosave. Wait for **Saved** before closing the tab. Retry a failed save or use **Save as copy** to preserve conflicting changes from another tab. Edits are limited to 2 MB per request. The workspace currently loads the account’s pages together for navigation and local search.

## Accounts

The API uses salted Argon2id password hashes. It sends an opaque bearer token to the browser and stores its SHA-256 digest in PostgreSQL. Sessions expire after seven days. Logging out revokes the current session. Email verification and social sign-in are outside this version.

The browser stores the token under `motion.token` in localStorage. Scripts running on this origin can read it. Use a dedicated origin and HTTPS outside local development. The editor stores structured JSON and accepts a restricted set of blocks and URL schemes.

## Verification

- `npm run build` compiles the API and builds the frontend.
- `npm run lint` runs frontend Oxlint.
- `npm test --prefix frontend` checks tab navigation, subpage placement and the editable line at the end of a page.
- With both dev servers running and Vite on port 5173, `npm run test:api --prefix backend` tests session handling, page access, validation, concurrent edits and deletion through the proxy. It creates temporary accounts and removes them from the configured database after each test.
- `npm run db:generate --prefix backend` generates migrations after changes to `backend/src/db/schema.ts`. Review each SQL file and commit it with its snapshot.
