# Motion

Motion is a browser-based Notion clone for learning. Keep changes small and traceable from a React component through an Express route to a PostgreSQL query.

## Working in this repository

- Create a new Git branch before starting each change.
- Use npm. The frontend and backend have separate manifests and lockfiles. Install dependencies in the package that uses them.
- For browser work, read `.agents/skills/modern-web-guidance/SKILL.md`. Keep the UI keyboard accessible and handle loading, empty and error states.
- For Drizzle work, read `backend/.agents/skills/drizzle/SKILL.md` and run Drizzle Kit from `backend/`.
- Keep the frontend on relative `/api` URLs. Validate request bodies in Express. Keep credentials and database code in the backend.
- Backend TypeScript compiles to Node ESM. Use `.js` extensions for relative imports in backend source.

## Database and verification

- Edit `backend/src/db/schema.ts`, then run `npm run db:generate --prefix backend`. Review the generated SQL and keep the migration and snapshot together.
- The target is hosted Aiven PostgreSQL. Verify the target before applying migrations. Preserve TLS verification. Never commit the connection URI or local certificate.
- Run `npm run build` and `npm run lint` from the root. For API changes, check the affected routes through the Vite proxy. Health checks only verify Express.
