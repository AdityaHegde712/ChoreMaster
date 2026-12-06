import { useState } from "react";
import { ArrowRightLeft, Check, FastForward, Loader2, X } from "lucide-react";
import type { DirectoryUser, TrackerAction, TrackerSummary } from "../types";

interface TrackerCardProps {
  tracker: TrackerSummary;
  users: DirectoryUser[];
  isAdmin: boolean;
  isBusy: boolean;
  onAction: (
    trackerId: string,
    action: TrackerAction,
    targetUserId?: string
  ) => Promise<void>;
}

/**
 * Displays a sequential queue tracker card with optional admin mutation controls.
 */
export function TrackerCard({
  tracker,
  users,
  isAdmin,
  isBusy,
  onAction,
}: TrackerCardProps) {
  const [swapOpen, setSwapOpen] = useState(false);
  const swapCandidates = users.filter((u) => u.id !== tracker.currentUser.id);
  const [selectedUserId, setSelectedUserId] = useState<string>(
    swapCandidates[0]?.id ?? ""
  );

  const effectiveTargetId =
    swapCandidates.find((u) => u.id === selectedUserId)?.id ??
    swapCandidates[0]?.id ??
    "";

  const handleConfirmSwap = async () => {
    if (!effectiveTargetId) return;
    await onAction(tracker.id, "swap", effectiveTargetId);
    setSwapOpen(false);
  };

  return (
    <article className="rounded-lg border border-[#2a2a2a] bg-[#181818] p-4 flex flex-col gap-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-[#e0e0e0] truncate">
          {tracker.label}
        </h3>
        {tracker.isSwapped && (
          <span className="shrink-0 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
            (Swapped)
          </span>
        )}
      </div>

      <div className="flex flex-col gap-0.5 min-w-0">
        <span className="text-[11px] uppercase tracking-wider text-[#9a9a9a]">
          Current Turn
        </span>
        <div className="text-xl font-semibold text-[#e0e0e0] truncate">
          {tracker.currentUser.name}
        </div>
        <div className="text-xs text-[#9a9a9a] truncate">
          Next: <span className="text-[#e0e0e0]">{tracker.nextUser.name}</span>
        </div>
      </div>

      {isAdmin && (
        <div className="pt-2 border-t border-[#2a2a2a] flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onAction(tracker.id, "complete")}
              className="inline-flex items-center justify-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              Done
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onAction(tracker.id, "skip")}
              className="inline-flex items-center justify-center gap-1.5 rounded border border-[#2a2a2a] bg-[#202020] px-2.5 py-1.5 text-xs font-medium text-[#e0e0e0] hover:bg-[#282828] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <FastForward className="h-3.5 w-3.5" />
              Skip
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setSwapOpen((prev) => !prev)}
              className="inline-flex items-center justify-center gap-1.5 rounded border border-[#2a2a2a] bg-[#202020] px-2.5 py-1.5 text-xs font-medium text-[#e0e0e0] hover:bg-[#282828] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {swapOpen ? (
                <X className="h-3.5 w-3.5" />
              ) : (
                <ArrowRightLeft className="h-3.5 w-3.5" />
              )}
              Swap
            </button>
          </div>

          {swapOpen && (
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <select
                aria-label={`Swap ${tracker.label} turn to`}
                value={effectiveTargetId}
                disabled={isBusy}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="flex-1 min-w-0 rounded border border-[#2a2a2a] bg-[#121212] px-2.5 py-1.5 text-xs text-[#e0e0e0] focus:outline-none focus:border-[#4a4a4a]"
              >
                {swapCandidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isBusy || !effectiveTargetId}
                onClick={() => void handleConfirmSwap()}
                className="shrink-0 rounded border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Confirm
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
