import type {
  AuditLogEntry,
  DirectoryUser,
  TrackerAction,
  TrackerSummary,
} from "../types";

interface AuditLogSectionProps {
  entries: AuditLogEntry[];
  trackers: TrackerSummary[];
  users: DirectoryUser[];
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds >= 0 && diffSeconds < 60) return "just now";
  if (diffSeconds >= 60 && diffSeconds < 3600) {
    return `${Math.floor(diffSeconds / 60)}m ago`;
  }
  if (diffSeconds >= 3600 && diffSeconds < 86400) {
    return `${Math.floor(diffSeconds / 3600)}h ago`;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function actionBadgeClass(action: TrackerAction): string {
  if (action === "complete") {
    return "border-emerald-500/35 bg-emerald-500/10 text-emerald-300";
  }
  if (action === "swap") {
    return "border-amber-500/35 bg-amber-500/10 text-amber-300";
  }
  return "border-[#2a2a2a] bg-[#202020] text-[#9a9a9a]";
}

/**
 * Displays a compact feed of recent sequential tracker actions.
 */
export function AuditLogSection({
  entries,
  trackers,
  users,
}: AuditLogSectionProps) {
  const trackerMap = new Map(trackers.map((t) => [t.id, t.label]));
  const userMap = new Map(users.map((u) => [u.id, u.name]));

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-[#9a9a9a]">
        Recent Activity
      </h2>

      {entries.length === 0 ? (
        <div className="rounded-lg border border-[#2a2a2a] bg-[#181818] p-4 text-xs text-[#9a9a9a]">
          No tracker activity recorded yet.
        </div>
      ) : (
        <ul className="rounded-lg border border-[#2a2a2a] bg-[#181818] divide-y divide-[#2a2a2a]">
          {entries.map((entry) => {
            const trackerLabel =
              trackerMap.get(entry.tracker_id) ?? entry.tracker_id;
            const assignedUser =
              userMap.get(entry.assigned_user_id) ?? entry.assigned_user_id;

            return (
              <li
                key={entry.id}
                className="px-4 py-3 flex items-center justify-between gap-3 min-w-0"
              >
                <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span
                    className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium uppercase ${actionBadgeClass(
                      entry.action
                    )}`}
                  >
                    {entry.action}
                  </span>
                  <span className="font-medium text-[#e0e0e0] truncate">
                    {trackerLabel}
                  </span>
                  <span className="text-[#9a9a9a] truncate">
                    {entry.action === "swap" ? "to" : "by"}{" "}
                    <span className="text-[#e0e0e0]">{assignedUser}</span>
                  </span>
                </div>
                <time
                  dateTime={entry.created_at}
                  className="shrink-0 text-[11px] text-[#9a9a9a] whitespace-nowrap"
                >
                  {formatTimestamp(entry.created_at)}
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
