export type ChoreId =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K";

export type RoommateId =
  | "member_1"
  | "member_2"
  | "member_3"
  | "member_4"
  | "member_5";

export type ChoreWeight = "Low" | "High" | null;

export interface ChoreDefinition {
  id: ChoreId;
  title: string;
  weight: ChoreWeight;
  description: string;
}

export const CHORES: Record<ChoreId, ChoreDefinition> = {
  A: {
    id: "A",
    title: "Dishwasher On",
    weight: "Low",
    description: "Turn on the dishwasher. No need to load or unload anything.",
  },
  B: {
    id: "B",
    title: "Dishwasher Unloading",
    weight: "Low",
    description: "Unload all clean dishes and place them back properly.",
  },
  C: {
    id: "C",
    title: "Kitchen Floor Sweep",
    weight: "Low",
    description: "Sweep the kitchen floor, especially near the cooking area.",
  },
  D: {
    id: "D",
    title: "Preparing Rice",
    weight: "Low",
    description:
      "Wash the rice, cook it, and clean the rice cooker and utensils.",
  },
  E: {
    id: "E",
    title: "Preprocessing Night Before",
    weight: "Low",
    description: "Soak chana or rajma, or defrost paneer for the next day.",
  },
  F: {
    id: "F",
    title: "Counter Clean",
    weight: "High",
    description: "Clean the full kitchen counter, including spills and stains.",
  },
  G: {
    id: "G",
    title: "Onion And Tomato Preprocessing",
    weight: "High",
    description: "Cut onions and tomatoes. Clean all used utensils and surfaces.",
  },
  H: {
    id: "H",
    title: "Cooker Dal Chana Rajma",
    weight: "High",
    description:
      "Prepare dal, chana, or rajma in the pressure cooker. Clean the cooker after use.",
  },
  I: {
    id: "I",
    title: "Preparing Masala",
    weight: "High",
    description: "Prepare the base masala and clean all pans and utensils used.",
  },
  J: {
    id: "J",
    title: "Stove Cleaning",
    weight: "High",
    description: "Clean the stove, including burners, oil stains, and spills.",
  },
  K: {
    id: "K",
    title: "Groceries & Trash Chute",
    weight: null,
    description:
      "Order groceries, arrange ordered items. Dispose of bags in the trash chute directly.",
  },
};

export const DAILY_ROTATION: Record<number, Record<RoommateId, ChoreId[]>> = {
  0: {
    member_1: ["F", "C", "K"],
    member_2: ["I", "A"],
    member_3: ["H", "D"],
    member_4: ["G", "B"],
    member_5: ["J", "E"],
  },
  1: {
    member_1: ["I", "A"],
    member_2: ["H", "D"],
    member_3: ["G", "B"],
    member_4: ["J", "E"],
    member_5: ["F", "C", "K"],
  },
  2: {
    member_1: ["H", "D"],
    member_2: ["G", "B"],
    member_3: ["J", "E"],
    member_4: ["F", "C", "K"],
    member_5: ["I", "A"],
  },
  3: {
    member_1: ["G", "B"],
    member_2: ["J", "E"],
    member_3: ["F", "C", "K"],
    member_4: ["I", "A"],
    member_5: ["H", "D"],
  },
  4: {
    member_1: ["J", "E"],
    member_2: ["F", "C", "K"],
    member_3: ["I", "A"],
    member_4: ["H", "D"],
    member_5: ["G", "B"],
  },
};

export interface DailyAssignments {
  dayOfMonth: number;
  dateIndex: number;
  timeZone: string;
  assignments: Record<RoommateId, ChoreDefinition[]>;
}

/**
 * Computes the 1-based day of month in the given IANA timezone.
 */
export function getDayOfMonthInTimezone(date: Date, timeZone: string): number {
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone,
    day: "numeric",
  }).format(date);
  return Number(formatted);
}

/**
 * Returns the deterministic (dayOfMonth % 5) chore assignments for all 5 roommates.
 */
export function getDailyAssignments(
  date: Date,
  timeZone: string
): DailyAssignments {
  const dayOfMonth = getDayOfMonthInTimezone(date, timeZone);
  const dateIndex = dayOfMonth % 5;
  const mapping = DAILY_ROTATION[dateIndex];

  const assignments = {} as Record<RoommateId, ChoreDefinition[]>;
  for (const roommate of Object.keys(mapping) as RoommateId[]) {
    assignments[roommate] = mapping[roommate].map((choreId) => CHORES[choreId]);
  }

  return {
    dayOfMonth,
    dateIndex,
    timeZone,
    assignments,
  };
}

export type TrackerAction = "complete" | "skip" | "swap";

export interface TrackerState {
  queueOrder: string[];
  currentIndex: number;
  overrideUserId: string | null;
}

export interface TrackerView {
  currentUserId: string;
  nextUserId: string;
  isSwapped: boolean;
}

export interface TrackerTransitionResult {
  nextState: TrackerState;
  effectiveCurrentUserId: string;
  nextUserId: string;
  assignedUserId: string;
}

/**
 * Derives the effective current assignee, next assignee, and swap status from tracker state.
 */
export function getTrackerView(state: TrackerState): TrackerView {
  const len = state.queueOrder.length;
  if (len === 0) {
    throw new Error("Tracker queueOrder cannot be empty");
  }
  const canonicalCurrent = state.queueOrder[state.currentIndex % len];
  const nextUserId = state.queueOrder[(state.currentIndex + 1) % len];
  return {
    currentUserId: state.overrideUserId ?? canonicalCurrent,
    nextUserId,
    isSwapped: state.overrideUserId !== null,
  };
}

/**
 * Applies a sequential tracker action (complete, skip, or swap) as a pure state transition.
 */
export function applyTrackerAction(
  state: TrackerState,
  action: TrackerAction,
  targetUserId?: string
): TrackerTransitionResult {
  const len = state.queueOrder.length;
  if (len === 0) {
    throw new Error("Tracker queueOrder cannot be empty");
  }

  const currentView = getTrackerView(state);

  if (action === "swap") {
    if (!targetUserId || !state.queueOrder.includes(targetUserId)) {
      throw new Error("Swap requires a valid targetUserId in queueOrder");
    }
    const nextState: TrackerState = {
      queueOrder: state.queueOrder,
      currentIndex: state.currentIndex,
      overrideUserId: targetUserId,
    };
    const nextView = getTrackerView(nextState);
    return {
      nextState,
      effectiveCurrentUserId: nextView.currentUserId,
      nextUserId: nextView.nextUserId,
      assignedUserId: targetUserId,
    };
  }

  const nextState: TrackerState = {
    queueOrder: state.queueOrder,
    currentIndex: (state.currentIndex + 1) % len,
    overrideUserId: null,
  };
  const nextView = getTrackerView(nextState);

  return {
    nextState,
    effectiveCurrentUserId: nextView.currentUserId,
    nextUserId: nextView.nextUserId,
    assignedUserId: currentView.currentUserId,
  };
}
