# Office Accounts & Billing (Full-Stack)

Full-stack conversion of `reference/office-accounts(1).html` preserving the exact UI, UX, CSS, print layouts (`A4`, `80 mm`, `58 mm`), and financial calculations, backed by PostgreSQL + Prisma ORM + Express + React + Vite + TypeScript.

## Project Structure

- `reference/office-accounts(1).html` — Original single-file reference application
- `shared/` — Shared TypeScript types, Zod validation schemas, and exact billing/accounting calculations
- `backend/` — Node.js + Express + TypeScript + Prisma ORM REST API
- `frontend/` — React + Vite + TypeScript + Zustand + TanStack Query + React Router
- `tests/e2e/` — Playwright functional & multi-viewport visual parity tests

## Prerequisites

- Node.js 22+
- npm 10+
- PostgreSQL 16+ (or 18)

## Environment Setup

1. Copy environment templates:
   - `backend/.env.example` -> `backend/.env`
   - `frontend/.env.example` -> `frontend/.env`
2. Set `DATABASE_URL` in `backend/.env`, for example:
   ```env
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/office_billing?schema=public"
   ```
3. Create the database `office_billing` in PostgreSQL.

## Commands

```bash
npm install
npm run db:generate
npm run db:migrate
npm run db:seed       # Optional: seeds the 6 default sample services
npm run dev           # Starts backend (:5000) and frontend (:5173)
```

Other workspace scripts:

```bash
npm run dev:frontend
npm run dev:backend
npm run build
npm run start
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run db:deploy
npm run db:studio
```

## Migrating Legacy `localStorage` Data (`office-accounts-v1`)

1. In the original HTML app, open **Settings -> Download backup** to export `office-accounts-backup-YYYY-MM-DD.json`.
2. In the new app, open **Settings -> Restore from backup**, select the JSON file, and confirm **Yes, replace with backup** — **or** run from CLI:
   ```bash
   npx --workspace=backend tsx src/utils/migrateLegacy.ts path/to/office-accounts-backup.json
   ```

## Backup, Recovery & Security

- **Database backups**: Schedule regular `pg_dump` backups of `office_billing` in addition to the app's JSON backup export.
- **Recovery**: Restore via `pg_restore` / `psql` or the transactional `POST /api/backup/restore` endpoint.
- **Network / Access Control**: Because the original UI intentionally has no login screen, deploy behind an authenticated reverse proxy (e.g. Nginx/Caddy/Cloudflare Access/VPN) on a private network, with PostgreSQL bound to localhost/private subnet only.
