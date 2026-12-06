import { beforeEach, describe, expect, it } from "vitest";
import app, { type Env } from "../../src/worker/index";
import { SESSION_COOKIE_NAME, createSessionCookieValue } from "../../src/worker/auth";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member";
}

interface TrackerRow {
  id: string;
  label: string;
  queue_order: string;
  current_index: number;
  override_user_id: string | null;
  updated_at: string;
}

interface AuditLogRow {
  id: number;
  tracker_id: string;
  action: "complete" | "skip" | "swap";
  assigned_user_id: string;
  acted_by_user_id: string;
  note: string | null;
  created_at: string;
}

function createMockD1(): {
  db: D1Database;
  users: UserRow[];
  trackers: TrackerRow[];
  auditLog: AuditLogRow[];
} {
  const users: UserRow[] = [
    {
      id: "aditya",
      name: "Aditya Hegde",
      email: "adityahegde712@gmail.com",
      role: "admin",
    },
    {
      id: "krishna",
      name: "Krishna Mula",
      email: "krishna@example.com",
      role: "member",
    },
    {
      id: "kushagra",
      name: "Kushagra Bainsla",
      email: "kushagra@example.com",
      role: "member",
    },
    {
      id: "himanshu",
      name: "Himanshu Jain",
      email: "himanshu@example.com",
      role: "member",
    },
    {
      id: "nitish",
      name: "Nitish Kumar",
      email: "nitish@example.com",
      role: "member",
    },
  ];

  const trackers: TrackerRow[] = [
    {
      id: "wet_waste",
      label: "Wet Waste",
      queue_order: JSON.stringify([
        "kushagra",
        "nitish",
        "himanshu",
        "aditya",
        "krishna",
      ]),
      current_index: 0,
      override_user_id: null,
      updated_at: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "dry_waste",
      label: "Dry Waste",
      queue_order: JSON.stringify([
        "aditya",
        "krishna",
        "kushagra",
        "nitish",
        "himanshu",
      ]),
      current_index: 0,
      override_user_id: null,
      updated_at: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "boxes_other",
      label: "Boxes and others",
      queue_order: JSON.stringify([
        "himanshu",
        "aditya",
        "krishna",
        "kushagra",
        "nitish",
      ]),
      current_index: 0,
      override_user_id: null,
      updated_at: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "sink_cleanup",
      label: "Sink Cleanup",
      queue_order: JSON.stringify([
        "aditya",
        "krishna",
        "kushagra",
        "himanshu",
        "nitish",
      ]),
      current_index: 0,
      override_user_id: null,
      updated_at: "2026-01-01T00:00:00.000Z",
    },
  ];

  const auditLog: AuditLogRow[] = [];
  let nextAuditId = 1;

  function executeQuery(sql: string, params: unknown[]) {
    const normalized = sql.replace(/\s+/g, " ").trim().toLowerCase();

    if (normalized.startsWith("select id, name, email, role from users where lower(email) = lower(?)")) {
      const target = String(params[0] ?? "").toLowerCase();
      const row = users.find((u) => u.email.toLowerCase() === target) ?? null;
      return { results: row ? [row] : [], first: row };
    }

    if (normalized.startsWith("select id, name, email, role from users")) {
      return { results: [...users], first: users[0] ?? null };
    }

    if (normalized.startsWith("select id, label, queue_order, current_index, override_user_id, updated_at from trackers where id = ?")) {
      const id = String(params[0] ?? "");
      const row = trackers.find((t) => t.id === id) ?? null;
      return { results: row ? [row] : [], first: row };
    }

    if (normalized.startsWith("select id, label, queue_order, current_index, override_user_id, updated_at from trackers")) {
      return { results: [...trackers], first: trackers[0] ?? null };
    }

    if (normalized.startsWith("select id, tracker_id, action, assigned_user_id, acted_by_user_id, note, created_at from audit_log")) {
      const sorted = [...auditLog].sort((a, b) => b.id - a.id).slice(0, 20);
      return { results: sorted, first: sorted[0] ?? null };
    }

    if (normalized.startsWith("update trackers set current_index = ?, override_user_id = ?, updated_at = ? where id = ?")) {
      const [currentIndex, overrideUserId, updatedAt, id] = params;
      const tracker = trackers.find((t) => t.id === id);
      if (tracker) {
        tracker.current_index = Number(currentIndex);
        tracker.override_user_id =
          overrideUserId === null || overrideUserId === undefined
            ? null
            : String(overrideUserId);
        tracker.updated_at = String(updatedAt);
      }
      return { results: [], first: null };
    }

    if (normalized.startsWith("insert into audit_log")) {
      const [trackerId, action, assignedUserId, actedByUserId, note, createdAt] =
        params;
      const entry: AuditLogRow = {
        id: nextAuditId++,
        tracker_id: String(trackerId),
        action: String(action) as AuditLogRow["action"],
        assigned_user_id: String(assignedUserId),
        acted_by_user_id: String(actedByUserId),
        note: note === null || note === undefined ? null : String(note),
        created_at: String(createdAt),
      };
      auditLog.push(entry);
      return { results: [], first: null };
    }

    throw new Error(`Unsupported mock SQL: ${sql}`);
  }

  function makeStatement(sql: string, params: unknown[] = []): D1PreparedStatement {
    return {
      bind(...bound: unknown[]) {
        return makeStatement(sql, bound);
      },
      async first<T = unknown>() {
        const res = executeQuery(sql, params);
        return (res.first ?? null) as T;
      },
      async all<T = unknown>() {
        const res = executeQuery(sql, params);
        return {
          results: res.results as T[],
          success: true,
          meta: {} as D1Result["meta"],
        };
      },
      async run() {
        executeQuery(sql, params);
        return {
          results: [],
          success: true,
          meta: {} as D1Result["meta"],
        };
      },
      async raw() {
        return [] as unknown as [string[], ...unknown[]];
      },
      // Internal helper for batch
      _sql: sql,
      _params: params,
    } as unknown as D1PreparedStatement & { _sql: string; _params: unknown[] };
  }

  const db = {
    prepare(sql: string) {
      return makeStatement(sql);
    },
    async batch(statements: D1PreparedStatement[]) {
      const results = [];
      for (const stmt of statements) {
        const s = stmt as D1PreparedStatement & {
          _sql: string;
          _params: unknown[];
        };
        executeQuery(s._sql, s._params);
        results.push({
          results: [],
          success: true,
          meta: {} as D1Result["meta"],
        });
      }
      return results;
    },
    async exec() {
      return { count: 0, duration: 0 };
    },
    async dump() {
      return new ArrayBuffer(0);
    },
    withSession() {
      return db;
    },
  } as unknown as D1Database;

  return { db, users, trackers, auditLog };
}

describe("API contract & RBAC", () => {
  const SESSION_SECRET = "test-session-secret-with-32-chars-minimum";
  let env: Env;
  let mockState: ReturnType<typeof createMockD1>;

  beforeEach(() => {
    mockState = createMockD1();
    env = {
      DB: mockState.db,
      ASSETS: {
        fetch: async () => new Response("Not Found", { status: 404 }),
      } as unknown as Fetcher,
      SESSION_SECRET,
      GOOGLE_CLIENT_ID: "test-client-id",
      GOOGLE_CLIENT_SECRET: "test-client-secret",
      APP_TIMEZONE: "America/Los_Angeles",
    };
  });

  async function cookieFor(user: UserRow): Promise<string> {
    const token = await createSessionCookieValue(user, SESSION_SECRET);
    return `${SESSION_COOKIE_NAME}=${token}`;
  }

  it("GET /api/dashboard returns 401 without session cookie", async () => {
    const res = await app.request("http://localhost/api/dashboard", {}, env);
    expect(res.status).toBe(401);
  });

  it("GET /api/dashboard returns 200 with today, 4 trackers, and auditLog for authenticated member", async () => {
    const memberCookie = await cookieFor(mockState.users[1]);
    const res = await app.request(
      "http://localhost/api/dashboard",
      {
        headers: { Cookie: memberCookie },
      },
      env
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      today: {
        dateIndex: number;
        assignments: Record<string, unknown[]>;
      };
      trackers: Array<{
        id: string;
        currentUser: { id: string; name: string };
        nextUser: { id: string; name: string };
        isSwapped: boolean;
      }>;
      auditLog: unknown[];
    };

    expect(body.today.dateIndex).toBeGreaterThanOrEqual(0);
    expect(body.today.dateIndex).toBeLessThan(5);
    expect(Object.keys(body.today.assignments)).toHaveLength(5);

    expect(body.trackers).toHaveLength(4);
    expect(body.trackers[0]).toMatchObject({
      id: "wet_waste",
      currentUser: { id: "kushagra", name: "Kushagra Bainsla" },
      nextUser: { id: "nitish", name: "Nitish Kumar" },
      isSwapped: false,
    });
    expect(Array.isArray(body.auditLog)).toBe(true);
  });

  it("GET /api/auth/me returns 401 when unauthenticated and 200 with user when authenticated", async () => {
    const unauth = await app.request("http://localhost/api/auth/me", {}, env);
    expect(unauth.status).toBe(401);

    const adminCookie = await cookieFor(mockState.users[0]);
    const auth = await app.request(
      "http://localhost/api/auth/me",
      {
        headers: { Cookie: adminCookie },
      },
      env
    );
    expect(auth.status).toBe(200);
    const body = (await auth.json()) as { user: UserRow };
    expect(body.user).toEqual(mockState.users[0]);
  });

  it("POST /api/trackers/:id/complete, /skip, /swap return 401 unauthenticated and 403 for member", async () => {
    const memberCookie = await cookieFor(mockState.users[1]);

    for (const action of ["complete", "skip", "swap"] as const) {
      const unauth = await app.request(
        `http://localhost/api/trackers/wet_waste/${action}`,
        {
          method: "POST",
          headers: { Origin: "http://localhost" },
        },
        env
      );
      expect(unauth.status).toBe(401);

      const forbidden = await app.request(
        `http://localhost/api/trackers/wet_waste/${action}`,
        {
          method: "POST",
          headers: {
            Cookie: memberCookie,
            Origin: "http://localhost",
            "Content-Type": "application/json",
          },
          body: action === "swap" ? JSON.stringify({ targetUserId: "aditya" }) : undefined,
        },
        env
      );
      expect(forbidden.status).toBe(403);
    }
  });

  it("POST /api/trackers/:id/complete, /skip, /swap succeed for admin and record audit_log", async () => {
    const adminCookie = await cookieFor(mockState.users[0]);

    // 1. Swap wet_waste to aditya
    const swapRes = await app.request(
      "http://localhost/api/trackers/wet_waste/swap",
      {
        method: "POST",
        headers: {
          Cookie: adminCookie,
          Origin: "http://localhost",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ targetUserId: "aditya", note: "Out of town" }),
      },
      env
    );
    expect(swapRes.status).toBe(200);
    expect(mockState.trackers[0].override_user_id).toBe("aditya");
    expect(mockState.trackers[0].current_index).toBe(0);
    expect(mockState.auditLog).toHaveLength(1);
    expect(mockState.auditLog[0]).toMatchObject({
      tracker_id: "wet_waste",
      action: "swap",
      assigned_user_id: "aditya",
      acted_by_user_id: "aditya",
    });

    // 2. Complete wet_waste -> clears override, advances index 0 -> 1
    const completeRes = await app.request(
      "http://localhost/api/trackers/wet_waste/complete",
      {
        method: "POST",
        headers: {
          Cookie: adminCookie,
          Origin: "http://localhost",
        },
      },
      env
    );
    expect(completeRes.status).toBe(200);
    expect(mockState.trackers[0].override_user_id).toBeNull();
    expect(mockState.trackers[0].current_index).toBe(1);
    expect(mockState.auditLog).toHaveLength(2);
    expect(mockState.auditLog[1]).toMatchObject({
      tracker_id: "wet_waste",
      action: "complete",
      assigned_user_id: "aditya",
    });

    // 3. Skip wet_waste -> advances index 1 -> 2
    const skipRes = await app.request(
      "http://localhost/api/trackers/wet_waste/skip",
      {
        method: "POST",
        headers: {
          Cookie: adminCookie,
          Origin: "http://localhost",
        },
      },
      env
    );
    expect(skipRes.status).toBe(200);
    expect(mockState.trackers[0].override_user_id).toBeNull();
    expect(mockState.trackers[0].current_index).toBe(2);
    expect(mockState.auditLog).toHaveLength(3);
    expect(mockState.auditLog[2]).toMatchObject({
      tracker_id: "wet_waste",
      action: "skip",
      assigned_user_id: "nitish",
    });
  });

  it("POST with mismatched Origin header returns 403 (CSRF guard)", async () => {
    const adminCookie = await cookieFor(mockState.users[0]);
    const res = await app.request(
      "http://localhost/api/trackers/wet_waste/complete",
      {
        method: "POST",
        headers: {
          Cookie: adminCookie,
          Origin: "https://evil.example.com",
        },
      },
      env
    );
    expect(res.status).toBe(403);
  });
});
