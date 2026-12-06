import { Hono } from "hono";
import {
  applyTrackerAction,
  getDailyAssignments,
  getTrackerView,
  type TrackerAction,
} from "../domain/chores";
import { getSessionUser, registerAuthRoutes } from "./auth";
import type { Env, SessionUser } from "./types";

export type { Env } from "./types";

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
  action: TrackerAction;
  assigned_user_id: string;
  acted_by_user_id: string;
  note: string | null;
  created_at: string;
}

const VALID_ACTIONS = new Set<TrackerAction>(["complete", "skip", "swap"]);

const app = new Hono<{ Bindings: Env }>();

// CSRF Origin guard for all POST API routes
app.use("/api/*", async (c, next) => {
  if (c.req.method === "POST") {
    const origin = c.req.header("Origin");
    if (origin) {
      try {
        const requestOrigin = new URL(c.req.url).origin;
        const headerOrigin = new URL(origin).origin;
        if (headerOrigin !== requestOrigin) {
          return c.json({ error: "Forbidden: invalid origin" }, 403);
        }
      } catch {
        return c.json({ error: "Forbidden: invalid origin" }, 403);
      }
    }
  }
  await next();
});

app.get("/api/health", (c) => {
  return c.json({ ok: true, service: "choremaster" });
});

registerAuthRoutes(app);

app.get("/api/dashboard", async (c) => {
  const user = await getSessionUser(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const timeZone = c.env.APP_TIMEZONE || "America/Los_Angeles";
  const today = getDailyAssignments(new Date(), timeZone);

  const [usersRes, trackersRes, auditRes] = await Promise.all([
    c.env.DB.prepare("SELECT id, name, email, role FROM users").all<SessionUser>(),
    c.env.DB.prepare(
      "SELECT id, label, queue_order, current_index, override_user_id, updated_at FROM trackers"
    ).all<TrackerRow>(),
    c.env.DB.prepare(
      "SELECT id, tracker_id, action, assigned_user_id, acted_by_user_id, note, created_at FROM audit_log ORDER BY id DESC LIMIT 20"
    ).all<AuditLogRow>(),
  ]);

  const userMap = new Map<string, SessionUser>();
  for (const u of usersRes.results) {
    userMap.set(u.id, u);
  }

  const resolveUser = (id: string) => {
    const found = userMap.get(id);
    return found ? { id: found.id, name: found.name } : { id, name: id };
  };

  const trackers = trackersRes.results.map((row) => {
    const queueOrder = JSON.parse(row.queue_order) as string[];
    const view = getTrackerView({
      queueOrder,
      currentIndex: row.current_index,
      overrideUserId: row.override_user_id,
    });

    return {
      id: row.id,
      label: row.label,
      queueOrder,
      currentIndex: row.current_index,
      overrideUserId: row.override_user_id,
      currentUser: resolveUser(view.currentUserId),
      nextUser: resolveUser(view.nextUserId),
      isSwapped: view.isSwapped,
      updatedAt: row.updated_at,
    };
  });

  return c.json({
    today,
    trackers,
    auditLog: auditRes.results,
    users: usersRes.results.map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
    })),
  });
});

app.post("/api/trackers/:id/:action", async (c) => {
  const user = await getSessionUser(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  if (user.role !== "admin") {
    return c.json({ error: "Forbidden: admin role required" }, 403);
  }

  const trackerId = c.req.param("id");
  const action = c.req.param("action") as TrackerAction;
  if (!VALID_ACTIONS.has(action)) {
    return c.json({ error: "Invalid tracker action" }, 400);
  }

  let body: { targetUserId?: string; note?: string } = {};
  try {
    const text = await c.req.text();
    if (text) {
      body = JSON.parse(text) as { targetUserId?: string; note?: string };
    }
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const tracker = await c.env.DB.prepare(
    "SELECT id, label, queue_order, current_index, override_user_id, updated_at FROM trackers WHERE id = ?"
  )
    .bind(trackerId)
    .first<TrackerRow>();

  if (!tracker) {
    return c.json({ error: "Tracker not found" }, 404);
  }

  const queueOrder = JSON.parse(tracker.queue_order) as string[];
  let transition;
  try {
    transition = applyTrackerAction(
      {
        queueOrder,
        currentIndex: tracker.current_index,
        overrideUserId: tracker.override_user_id,
      },
      action,
      body.targetUserId
    );
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : "Invalid transition" },
      400
    );
  }

  const now = new Date().toISOString();
  const note = typeof body.note === "string" ? body.note.trim() || null : null;

  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE trackers SET current_index = ?, override_user_id = ?, updated_at = ? WHERE id = ?"
    ).bind(
      transition.nextState.currentIndex,
      transition.nextState.overrideUserId,
      now,
      trackerId
    ),
    c.env.DB.prepare(
      "INSERT INTO audit_log (tracker_id, action, assigned_user_id, acted_by_user_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(
      trackerId,
      action,
      transition.assignedUserId,
      user.id,
      note,
      now
    ),
  ]);

  return c.json({
    ok: true,
    tracker: {
      id: tracker.id,
      label: tracker.label,
      queueOrder,
      currentIndex: transition.nextState.currentIndex,
      overrideUserId: transition.nextState.overrideUserId,
      effectiveCurrentUserId: transition.effectiveCurrentUserId,
      nextUserId: transition.nextUserId,
      updatedAt: now,
    },
  });
});

app.all("*", (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
