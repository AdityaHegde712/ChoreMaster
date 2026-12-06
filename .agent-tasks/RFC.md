# RFC: ChoreMaster Apartment 327 Architecture Specification

## 1. Business Context & Drivers
- **Goal**: Provide a mobile-first apartment chore dashboard accessible on any Wi-Fi or internet connection.
- **Target Users**: Five roommates in Apartment 327 (Aditya, Krishna, Kushagra, Himanshu, Nitish).
- **Primary Workflows**:
  1. View today's deterministic `(dayOfMonth % 5)` chore assignments (`A` through `K`).
  2. View current assignees for four sequential queues (`wet_waste`, `dry_waste`, `boxes_other`, `sink_cleanup`).
  3. Admin checks off, skips, or swaps a sequential queue turn and records an audit event.
  4. View recent completion, skip, and swap history on the dashboard.
- **Explicit Non-Goals**:
  - Expense splitting, pantry inventory, and shared shopping lists (handled by Splitwise).
  - Completion checkboxes or history tracking for daily `(dayOfMonth % 5)` chores.
  - Telegram or Signal chat bot integrations.
  - Self-hosted local server hardware.

## 2. Non-Functional Requirements (NFRs) & SLAs
- **Latency**: API reads and writes must complete in `<200ms` P95 at the Cloudflare edge.
- **Throughput**: Expected load is `<100` requests per day across 5 users.
- **Data Volume**: D1 SQLite storage will stay under `5 MB` for multi-year audit logs.
- **Availability**: Target `99.9%` uptime with zero cold-start pauses via Cloudflare Workers and D1.
- **Security & Access Control**:
  - All API routes require a valid signed HTTP-only session cookie.
  - Login restricts access to the 5 allowlisted roommate emails via Google or GitHub OAuth.
  - Tracker mutations (`complete`, `skip`, `swap`) require `role = 'admin'`.

## 3. System Architecture & Interaction Loops

### Primary Interaction Loops
1. **Authentication Loop (No Sign-Up)**: User clicks "Sign in with Google" -> Worker redirects to Google OAuth -> Callback checks `email_verified === true` and looks up `LOWER(email)` in D1 `users` -> If absent, Worker returns `403 Forbidden` -> If present, Worker reads `role` (`'admin'` for `adityahegde712@gmail.com`, `'member'` for others) and sets an HMAC-SHA256 signed HTTP-only cookie.
2. **Dashboard Read Loop**: Client requests `GET /api/dashboard` -> Worker computes `dayOfMonth % 5` in `APP_TIMEZONE` -> Worker queries D1 `trackers` and `audit_log` (last 20 events) -> Client renders daily cards and sequential queue cards.
3. **Admin Mutation Loop**: Admin clicks Check Off, Skip, or Swap -> Client sends `POST /api/trackers/:id/{action}` -> Worker verifies `admin` role -> Worker updates `trackers` and inserts `audit_log` inside one D1 batch transaction -> Client refreshes dashboard state.

```mermaid
sequenceDiagram
    participant U as Roommate Browser
    participant W as Cloudflare Worker (Hono)
    participant D as Cloudflare D1 (SQLite)
    participant O as Google/GitHub OAuth

    U->>W: GET /api/auth/login
    W-->>U: 302 Redirect to OAuth
    O-->>U: 302 Callback with code
    U->>W: GET /api/auth/callback?code=...
    W->>O: Exchange code for email
    W->>D: SELECT role FROM users WHERE email = ?
    D-->>W: Allowlisted user record
    W-->>U: Set-Cookie (HTTP-only signed session)

    U->>W: POST /api/trackers/wet_waste/complete
    W->>W: Verify session cookie & role == 'admin'
    W->>D: Batch: UPDATE trackers + INSERT audit_log
    D-->>W: Commit OK
    W-->>U: 200 OK (updated tracker + audit entry)
```

### Data Model (Cloudflare D1 / SQLite)
- `users`: `id TEXT PK`, `name TEXT`, `email TEXT UNIQUE`, `role TEXT CHECK(role IN ('admin','member'))`.
- `trackers`: `id TEXT PK`, `label TEXT`, `queue_order TEXT` (JSON array of 5 user IDs), `current_index INTEGER`, `override_user_id TEXT NULL`, `updated_at TEXT`.
- `audit_log`: `id INTEGER PK AUTOINCREMENT`, `tracker_id TEXT`, `action TEXT CHECK(action IN ('complete','skip','swap'))`, `assigned_user_id TEXT`, `acted_by_user_id TEXT`, `note TEXT`, `created_at TEXT`.

### Sequential Queue State Rules
- **Complete**: Clear `override_user_id`. Advance `current_index = (current_index + 1) % 5`. Log `assigned_user_id` (the person who completed it).
- **Skip**: Clear `override_user_id`. Advance `current_index = (current_index + 1) % 5`. Log `action = 'skip'`.
- **Swap**: Set `override_user_id` to the chosen replacement user for the current turn only. Do not advance `current_index`. Log `action = 'swap'`.

## 4. Technical Trade-Offs & Discarded Alternatives
- **Selected Path**: Single-origin Cloudflare Worker with Static Assets (React + Vite + TypeScript + shadcn/ui dark theme) and Cloudflare D1.
  - Zero CORS issues, zero idle pausing, `$0/month` hosting, and one `wrangler deploy` command.
- **Alternative A (GitHub Pages + Supabase/Neon)**: Rejected because Supabase pauses after 7 idle days and cross-origin cookie auth adds friction.
- **Alternative B (WebAuthn Passkeys + OAuth)**: Rejected for MVP to avoid WebAuthn RP-ID complexity; OAuth allowlist covers 5 users cleanly.
- **Alternative C (Always-on Local Server / Raspberry Pi)**: Rejected per user constraint against maintaining local server hardware.

## 5. Security & Failure Modes
- **Unauthorized Access**: Reject unauthenticated requests with `401`. Reject non-allowlisted OAuth emails with `403`. Reject non-admin mutations with `403`.
- **CSRF Protection**: Enforce `SameSite=Lax` HTTP-only cookies and verify `Origin` header on `POST` requests.
- **Concurrent Admin Writes**: Use D1 `batch()` atomic statements or optimistic `updated_at` check to prevent double-advancing `current_index`.
- **Timezone Drift**: Compute `dayOfMonth % 5` using `Intl.DateTimeFormat` with `APP_TIMEZONE` (default `America/Los_Angeles`) on the server so all phones see the same day.

## 6. Phased Rollout & Git Workflow
- **Git Workflow**: Quick Mode on single `main` branch with conventional commits and GitHub Actions CI.
- **Phase 1**: Repo init, Cloudflare Worker + D1 + OAuth spike, and CI pipeline.
- **Phase 2**: Frozen contract tests, pure `date % 5` + round-robin domain logic, D1 schema, and API routes.
- **Phase 3**: React dark minimal UI (`#121212`), mobile layout (`360px`), and live Cloudflare deployment.
