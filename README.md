# Motion

A browser-based Notion clone for learning. The starter lets you create page titles and list them newest first. It has one shared workspace with no authentication. Use a development database.

## Start locally

Use Node.js 24 or newer with npm. Run commands from the project root.

1. On a fresh checkout, run `npm run setup` and copy `backend/.env.example` to `backend/.env`.
2. From the Aiven PostgreSQL service overview, copy the **Service URI** into `DATABASE_URL` in `backend/.env`. Download the project CA certificate as `backend/ca.pem`. Both files are ignored by Git. See [Aiven’s Node.js connection guide](https://aiven.io/docs/products/postgresql/howto/connect-node).
3. Check that the URI points to your development database. Run `npm run db:migrate` to apply the initial pages migration there.
4. Run `npm run dev:api` and `npm run dev:web` in separate terminals. Open the URL printed by Vite, usually http://localhost:5173.

Vite forwards `/api` to Express at `127.0.0.1:3000`. Open `/api/health` to check Express. Create a page and reload the browser to verify persistence. If the list fails to load, check the backend terminal, certificate, Aiven IP allowlist and migration status.

## Development

- `npm run build` compiles the API and builds the frontend.
- `npm run lint` runs frontend Oxlint.
- `npm run db:generate --prefix backend` generates migrations after changes to `backend/src/db/schema.ts`.
- `npm run db:studio --prefix backend` opens Drizzle Studio against the configured database.

Drizzle ORM and Kit use matching 1.0.0-rc.6 releases. Both the API and Kit use `backend/src/db/config.ts` to set TLS mode to `verify-full` and load the Aiven CA relative to the backend directory.
