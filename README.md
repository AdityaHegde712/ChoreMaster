# ChoreMaster

Apartment chore dashboard deployed on Cloudflare Workers (Static Assets + Hono) and Cloudflare D1.

## Features
- **Daily Schedule (`date % 5`)**: Read-only daily chore bundles (`A`-`K`) computed server-side in `APP_TIMEZONE`.
- **Sequential Queues**: Independent round-robin trackers for `wet_waste`, `dry_waste`, `boxes_other`, and `sink_cleanup`.
- **Admin Controls**: Only the admin account can mark turns Done, Skip, or Swap for the current turn.
- **Audit Log**: Chronological history of all queue completions, skips, and swaps.
- **1-Click Google OAuth**: Allowlisted roommate login with HMAC-SHA256 signed HTTP-only session cookies.

## Stack
- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4 (dark minimal UI)
- **Backend**: Hono on Cloudflare Workers
- **Database**: Cloudflare D1 (SQLite)
- **Tests**: Vitest

## Local Setup
1. Install dependencies:
   ```bash
   npm ci
   ```
2. Copy `.env.example` to `.dev.vars` for local Wrangler secrets (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`, `APP_TIMEZONE`).
3. Create your local D1 schema and copy `migrations/0002_seed.sql.example` to `migrations/0002_seed.local.sql` with roommate emails, then apply locally:
   ```bash
   npx wrangler d1 execute choremaster-db --local --file=migrations/0002_seed.local.sql
   ```
4. Run verification checks:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

## Deployment
```bash
npx wrangler deploy
```
