import { useCallback, useEffect, useState } from "react";
import { Loader2, LogOut, Shield, User } from "lucide-react";
import { AuditLogSection } from "./components/AuditLogSection";
import { DailyChoresSection } from "./components/DailyChoresSection";
import { TrackerCard } from "./components/TrackerCard";
import type {
  DashboardPayload,
  SessionUser,
  TrackerAction,
} from "./types";

const TRACKER_ORDER = ["wet_waste", "dry_waste", "boxes_other", "sink_cleanup"];

export function App() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyTrackerId, setBusyTrackerId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const fetchDashboard = useCallback(async (): Promise<boolean> => {
    const res = await fetch("/api/dashboard", { credentials: "same-origin" });
    if (res.status === 401) {
      setUser(null);
      setDashboard(null);
      return false;
    }
    if (!res.ok) {
      throw new Error(`Failed to load dashboard (${res.status})`);
    }
    const data = (await res.json()) as DashboardPayload;
    setDashboard(data);
    return true;
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        setLoading(true);
        setError(null);

        const meRes = await fetch("/api/auth/me", {
          credentials: "same-origin",
        });
        if (!active) return;

        if (meRes.status === 401) {
          setUser(null);
          setDashboard(null);
          return;
        }
        if (!meRes.ok) {
          throw new Error(`Failed to verify session (${meRes.status})`);
        }

        const meData = (await meRes.json()) as { user: SessionUser };
        if (!active) return;
        setUser(meData.user);

        await fetchDashboard();
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Unexpected error");
      } finally {
        if (active) setLoading(false);
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, [fetchDashboard]);

  const handleTrackerAction = async (
    trackerId: string,
    action: TrackerAction,
    targetUserId?: string
  ) => {
    try {
      setBusyTrackerId(trackerId);
      setError(null);

      const res = await fetch(`/api/trackers/${trackerId}/${action}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: targetUserId ? JSON.stringify({ targetUserId }) : undefined,
      });

      if (res.status === 401) {
        setUser(null);
        setDashboard(null);
        return;
      }

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? `Action failed (${res.status})`);
      }

      await fetchDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update tracker");
    } finally {
      setBusyTrackerId(null);
    }
  };

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      setUser(null);
      setDashboard(null);
      setLoggingOut(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#121212] text-[#e0e0e0] flex items-center justify-center p-4">
        <div className="flex items-center gap-2 text-sm text-[#9a9a9a]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading ChoreMaster...</span>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-[#121212] text-[#e0e0e0] flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-lg border border-[#2a2a2a] bg-[#181818] p-6 flex flex-col gap-5 text-center">
          <div className="flex flex-col gap-1">
            <h1 className="text-lg font-semibold text-[#e0e0e0]">
              ChoreMaster — Apartment 327
            </h1>
            <p className="text-xs text-[#9a9a9a]">
              Roommate chore rotation &amp; shared queue tracker.
            </p>
          </div>

          {error && (
            <p className="rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <a
            href="/api/auth/login"
            className="inline-flex items-center justify-center rounded border border-[#2a2a2a] bg-[#e0e0e0] px-4 py-2.5 text-sm font-medium text-[#121212] hover:bg-white transition-colors"
          >
            Sign in with Google
          </a>
        </div>
      </main>
    );
  }

  const orderedTrackers = [...(dashboard?.trackers ?? [])].sort((a, b) => {
    const idxA = TRACKER_ORDER.indexOf(a.id);
    const idxB = TRACKER_ORDER.indexOf(b.id);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });

  return (
    <div className="min-h-screen bg-[#121212] text-[#e0e0e0]">
      <header className="border-b border-[#2a2a2a] bg-[#181818]">
        <div className="mx-auto max-w-5xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-sm sm:text-base font-semibold text-[#e0e0e0] truncate">
              ChoreMaster — Apt 327
            </h1>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs text-[#e0e0e0] truncate max-w-[110px] sm:max-w-none">
              {user.name}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium ${
                user.role === "admin"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-[#2a2a2a] bg-[#202020] text-[#9a9a9a]"
              }`}
            >
              {user.role === "admin" ? (
                <Shield className="h-3 w-3" />
              ) : (
                <User className="h-3 w-3" />
              )}
              {user.role}
            </span>
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1 rounded border border-[#2a2a2a] bg-[#121212] px-2.5 py-1 text-xs text-[#e0e0e0] hover:bg-[#202020] disabled:opacity-50 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 flex flex-col gap-8">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300 flex items-center justify-between gap-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="shrink-0 text-rose-200 underline hover:no-underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#9a9a9a]">
            Sequential Queues
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {orderedTrackers.map((tracker) => (
              <TrackerCard
                key={tracker.id}
                tracker={tracker}
                users={dashboard?.users ?? []}
                isAdmin={user.role === "admin"}
                isBusy={busyTrackerId === tracker.id}
                onAction={handleTrackerAction}
              />
            ))}
          </div>
        </section>

        {dashboard && (
          <>
            <DailyChoresSection
              today={dashboard.today}
              users={dashboard.users}
              currentUserId={user.id}
            />
            <AuditLogSection
              entries={dashboard.auditLog}
              trackers={dashboard.trackers}
              users={dashboard.users}
            />
          </>
        )}
      </main>
    </div>
  );
}
