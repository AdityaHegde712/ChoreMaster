# Execution Blueprint: ChoreMaster (Apartment 327)

## Phase 1: Spike, Repo Init & CI Setup (~1 hour)
- [x] Action 1: Initialize Git repository on `main` (`git init -b main`) with `.gitignore` and `.env.example` (OAuth client ID/secret, `SESSION_SECRET`, `APP_TIMEZONE`).
- [x] Action 2: Scaffold Vite + React + TypeScript + Hono + Wrangler (`wrangler.toml` with Static Assets and D1 binding).
- [x] Action 3: Create D1 schema migration (`migrations/0001_init.sql`) and seed template (`migrations/0002_seed.sql.example`) mapping `adityahegde712@gmail.com` as `admin` and the 4 roommates as `member`.
- [x] Action 4: Add `.github/workflows/ci.yml` running `npm ci`, `npm run typecheck`, `npm run lint`, and `npm test` on `main`.
- **Exit Criteria**: `npx wrangler d1 migrations apply --local` succeeds, `npm run build` succeeds, and local Worker responds `200 OK` on `/api/health`.

## Phase 2: Contract Tests, Domain Logic & API (~1.5 hours)
- [x] Action 1: Write frozen contract tests in `tests/spec/` covering `dayOfMonth % 5` mapping (`docs/chores.md`), round-robin `complete`/`skip`/`swap` transitions, and RBAC (`401`/`403`).
- [x] Action 2: Implement pure domain module (`src/domain/chores.ts`) for `A`-`K` definitions, `dayOfMonth % 5` table, and queue state transitions.
- [x] Action 3: Implement 1-click Google OAuth routes (`/api/auth/login`, `/api/auth/callback`, `/api/auth/logout`, `/api/auth/me`) verifying `email_verified`, D1 `users` allowlist, and `role` (`admin` vs `member`).
- [x] Action 4: Implement `/api/dashboard` and admin-only `/api/trackers/:id/{complete,skip,swap}` with atomic D1 `batch()` audit logging.
- **Exit Criteria**: `npm test` passes 100% of `tests/spec/` assertions green; `POST` without admin session returns `403`.

## Phase 3: Dark Minimal UI & Deployment (~1.5 hours)
- [x] Action 1: Configure Tailwind CSS + shadcn/ui dark theme (`#121212` background, `#e0e0e0` text, hairline borders).
- [x] Action 2: Build mobile-first (`360px`) Dashboard view: Today's `date % 5` Chore Cards, 4 Sequential Tracker Cards (current + next person), and Audit Log feed.
- [x] Action 3: Add Admin Controls on Tracker Cards (Check Off, Skip, Swap modal) visible only when `user.role === 'admin'`.
- [ ] Action 4: Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and verify live Cloudflare Workers + D1 deployment. (Local checks & build verified; live Cloudflare deployment pending user's Cloudflare & Google OAuth secrets.)
- **Exit Criteria**: All CI checks pass, mobile viewport renders without horizontal overflow, and live `*.workers.dev` URL serves authenticated dashboard.

## vNext Proposed Additions (Deferred Scope)
- [ ] Deferred Item 1: Per-chore admin escalation (allow owner admin to grant `admin` role to another roommate for `wet_waste`, `dry_waste`, `boxes_other`, or `sink_cleanup`).
- [ ] Deferred Item 2: WebAuthn Passkeys as a secondary login method alongside OAuth.
