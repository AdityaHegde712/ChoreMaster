import type { DailyAssignmentsPayload, DirectoryUser } from "../types";

interface DailyChoresSectionProps {
  today: DailyAssignmentsPayload;
  users: DirectoryUser[];
  currentUserId: string;
}

function formatTodayDate(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(new Date());
  } catch {
    return new Date().toDateString();
  }
}

function weightBadgeClass(weight: "Low" | "High" | null): string {
  if (weight === "High") {
    return "border-rose-500/35 bg-rose-500/10 text-rose-300";
  }
  if (weight === "Low") {
    return "border-sky-500/35 bg-sky-500/10 text-sky-300";
  }
  return "border-[#2a2a2a] bg-[#202020] text-[#9a9a9a]";
}

/**
 * Renders the read-only daily chore rotation (dayOfMonth % 5) for all 5 roommates.
 */
export function DailyChoresSection({
  today,
  users,
  currentUserId,
}: DailyChoresSectionProps) {
  const userNameMap = new Map(users.map((u) => [u.id, u.name]));
  const roommateIds = Object.keys(today.assignments);
  const dateLabel = formatTodayDate(today.timeZone);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#9a9a9a]">
          Today&apos;s Daily Chores
        </h2>
        <div className="flex items-center gap-2 text-xs text-[#9a9a9a]">
          <span>{dateLabel}</span>
          <span className="rounded border border-[#2a2a2a] bg-[#181818] px-2 py-0.5 font-mono text-[11px] text-[#e0e0e0]">
            date % 5 = {today.dateIndex}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {roommateIds.map((roommateId) => {
          const chores = today.assignments[roommateId] ?? [];
          const displayName = userNameMap.get(roommateId) ?? roommateId;
          const isCurrentUser = roommateId === currentUserId;

          return (
            <article
              key={roommateId}
              className={`rounded-lg border p-4 flex flex-col gap-2.5 min-w-0 ${
                isCurrentUser
                  ? "border-emerald-500/50 bg-[#1a1f1c]"
                  : "border-[#2a2a2a] bg-[#181818]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#e0e0e0] truncate">
                  {displayName}
                </h3>
                {isCurrentUser && (
                  <span className="shrink-0 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                    You
                  </span>
                )}
              </div>

              <ul className="flex flex-col gap-2">
                {chores.map((chore) => (
                  <li
                    key={chore.id}
                    className="flex items-start justify-between gap-2 text-xs border-t border-[#2a2a2a] pt-2 first:border-t-0 first:pt-0"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-mono font-semibold text-[#9a9a9a] mr-1.5">
                        {chore.id}
                      </span>
                      <span className="text-[#e0e0e0] break-words">
                        {chore.title}
                      </span>
                    </div>
                    {chore.weight && (
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${weightBadgeClass(
                          chore.weight
                        )}`}
                      >
                        {chore.weight}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </section>
  );
}
