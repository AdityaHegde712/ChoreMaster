# Architecture Decision Records (ADRs)

---

# ADR-001: Cloudflare Workers with Static Assets and D1 for Hosting

## Status
Accepted

## Context
- The user cannot run an always-on local server and needs Wi-Fi and internet access without a custom domain.
- GitHub Pages user domain (`<user>.github.io`) hosts a portfolio site.
- The app needs a tiny persistent SQLite database at `$0/month` with zero idle pausing.

## Decision
- Deploy both the React SPA and Hono API on a single Cloudflare Worker using Static Assets and Cloudflare D1.
- Serve the application from a free `*.workers.dev` (or `*.pages.dev`) subdomain.

## Consequences

### Positive
- Zero CORS configuration because frontend and API share one origin.
- Zero 7-day idle pauses and zero cold-start database delays.
- Single `wrangler deploy` command ships both frontend and backend.

### Negative & Trade-Offs
- Application couples to Cloudflare Workers runtime and D1 SQLite SQL dialect.

## Discarded Alternatives
- **Supabase / Neon + GitHub Pages**: Rejected because Supabase pauses after 7 idle days and cross-origin cookies add complexity.
- **Local Raspberry Pi / Termux**: Rejected because the user does not want to maintain local server hardware.

---

# ADR-002: Allowlisted Google/GitHub OAuth with Admin-Only Queue Mutations

## Status
Accepted

## Context
- Five roommates share the dashboard, and only the owner manages trash and sink cleanup turns.
- All roommates need frictionless login without managing passwords.

## Decision
- Authenticate users via 1-click Google OAuth in the Cloudflare Worker with zero sign-up flow.
- Pre-populate the 5 roommate emails in the D1 `users` table (via `wrangler d1 execute` or Worker secret, never committed to public Git).
- Assign `role = 'admin'` to `adityahegde712@gmail.com` and `role = 'member'` to the 4 roommates.
- Require `email_verified === true` from OAuth, then issue HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax` session cookies.
- Restrict `complete`, `skip`, and `swap` mutations to `role = 'admin'`.

## Consequences

### Positive
- Eliminates password storage and prevents unauthorized public access.
- Enforces single-admin control over sequential queues while keeping reads fast for roommates.

### Negative & Trade-Offs
- Requires configuring OAuth client credentials in Cloudflare secrets and `.env.example` for local dev.

## Discarded Alternatives
- **WebAuthn Passkeys + OAuth**: Rejected for MVP due to higher implementation complexity; deferrable if needed later.
- **Shared Household PIN**: Rejected because individual OAuth identity enables future per-chore admin escalation.

---

# ADR-003: Literal `dayOfMonth % 5` Daily Rotation and 4 Sequential Queues

## Status
Accepted

## Context
- `docs/chores.md` defines 11 chores (`A` through `K`) mapped via `date % 5` and 4 sequential lists.
- Daily chores are trust-based and do not require completion tracking.
- Trash (`wet_waste`, `dry_waste`, `boxes_other`) and `sink_cleanup` occur irregularly and require turn tracking.

## Decision
- Compute `dayOfMonth % 5` server-side in `APP_TIMEZONE` as a read-only daily schedule.
- Accept the known `31st -> 1st` day-of-month repeat behavior per user confirmation.
- Model the 4 irregular chores as independent round-robin queues in D1 `trackers` with `audit_log` history.
- Implement `swap` as a single-turn `override_user_id` that preserves the canonical `queue_order`.

## Consequences

### Positive
- Matches `docs/chores.md` exactly with zero drift between documentation and code.
- Preserves canonical round-robin fairness after one-off swaps.

### Negative & Trade-Offs
- `31st` and `1st` assign the same `date % 5 = 1` bundle; accepted by owner.

## Discarded Alternatives
- **Days-since-epoch `% 5`**: Rejected by owner in favor of literal `dayOfMonth % 5`.
- **Daily chore checkboxes**: Rejected by owner because daily chores are trust-based and optional.

---

# ADR-004: React + Vite (TypeScript) + shadcn/ui Dark Minimal UI

## Status
Accepted

## Context
- The application is accessed primarily on mobile phones over apartment Wi-Fi.
- Workspace preferences mandate a dark minimal flat UI (`#121212` background, `#e0e0e0` text, hairline borders) and no Bootstrap.

## Decision
- Build the frontend with React, Vite, TypeScript, Tailwind CSS, and shadcn/ui components.
- Use a responsive single-column card layout optimized for `360px` viewports.

## Consequences

### Positive
- Fast mobile load times, strong TypeScript type safety, and clean accessible UI primitives.

### Negative & Trade-Offs
- Adds a Vite build step compared to raw HTML/JS.

## Discarded Alternatives
- **Vanilla HTML/JS**: Rejected per user selection of React + Vite + shadcn/ui.

---

# ADR-005: Git Quick Mode with GitHub Actions CI

## Status
Accepted

## Context
- The repository is a small apartment utility with one primary developer.
- The user requested Git Quick Mode and GitHub Workflows activation.

## Decision
- Use a single `main` branch with atomic conventional commits and direct pushes (`git push origin main`).
- Configure `.github/workflows/ci.yml` to run typecheck, lint, and Vitest tests on every push to `main`.

## Consequences

### Positive
- Eliminates branch/PR ceremony while preserving automated test and build verification.

### Negative & Trade-Offs
- No PR review gate; mitigated by running CI and local tests before pushing.

## Discarded Alternatives
- **Git Full Mode (`dev` + feature branches + PRs)**: Rejected per user selection of Quick Mode.
