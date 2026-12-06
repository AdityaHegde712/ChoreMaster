import { describe, expect, it } from "vitest";
import {
  CHORES,
  DAILY_ROTATION,
  applyTrackerAction,
  getDailyAssignments,
  getDayOfMonthInTimezone,
  getTrackerView,
  type TrackerState,
} from "../../src/domain/chores";

describe("Chore definitions (docs/chores.md)", () => {
  it("defines all 11 chores A through K with matching titles, weights, and descriptions", () => {
    expect(Object.keys(CHORES)).toEqual([
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
      "H",
      "I",
      "J",
      "K",
    ]);

    expect(CHORES.A).toEqual({
      id: "A",
      title: "Dishwasher On",
      weight: "Low",
      description: "Turn on the dishwasher. No need to load or unload anything.",
    });
    expect(CHORES.B).toEqual({
      id: "B",
      title: "Dishwasher Unloading",
      weight: "Low",
      description: "Unload all clean dishes and place them back properly.",
    });
    expect(CHORES.C).toEqual({
      id: "C",
      title: "Kitchen Floor Sweep",
      weight: "Low",
      description: "Sweep the kitchen floor, especially near the cooking area.",
    });
    expect(CHORES.D).toEqual({
      id: "D",
      title: "Preparing Rice",
      weight: "Low",
      description:
        "Wash the rice, cook it, and clean the rice cooker and utensils.",
    });
    expect(CHORES.E).toEqual({
      id: "E",
      title: "Preprocessing Night Before",
      weight: "Low",
      description: "Soak chana or rajma, or defrost paneer for the next day.",
    });
    expect(CHORES.F).toEqual({
      id: "F",
      title: "Counter Clean",
      weight: "High",
      description:
        "Clean the full kitchen counter, including spills and stains.",
    });
    expect(CHORES.G).toEqual({
      id: "G",
      title: "Onion And Tomato Preprocessing",
      weight: "High",
      description:
        "Cut onions and tomatoes. Clean all used utensils and surfaces.",
    });
    expect(CHORES.H).toEqual({
      id: "H",
      title: "Cooker Dal Chana Rajma",
      weight: "High",
      description:
        "Prepare dal, chana, or rajma in the pressure cooker. Clean the cooker after use.",
    });
    expect(CHORES.I).toEqual({
      id: "I",
      title: "Preparing Masala",
      weight: "High",
      description: "Prepare the base masala and clean all pans and utensils used.",
    });
    expect(CHORES.J).toEqual({
      id: "J",
      title: "Stove Cleaning",
      weight: "High",
      description: "Clean the stove, including burners, oil stains, and spills.",
    });
    expect(CHORES.K).toEqual({
      id: "K",
      title: "Groceries & Trash Chute",
      weight: null,
      description:
        "Order groceries, arrange ordered items. Dispose of bags in the trash chute directly.",
    });
  });
});

describe("Daily (dayOfMonth % 5) rotation (docs/chores.md)", () => {
  it("maps indices 0..4 across all 5 roommates exactly per docs/chores.md", () => {
    expect(DAILY_ROTATION[0]).toEqual({
      member_1: ["F", "C", "K"],
      member_2: ["I", "A"],
      member_3: ["H", "D"],
      member_4: ["G", "B"],
      member_5: ["J", "E"],
    });
    expect(DAILY_ROTATION[1]).toEqual({
      member_1: ["I", "A"],
      member_2: ["H", "D"],
      member_3: ["G", "B"],
      member_4: ["J", "E"],
      member_5: ["F", "C", "K"],
    });
    expect(DAILY_ROTATION[2]).toEqual({
      member_1: ["H", "D"],
      member_2: ["G", "B"],
      member_3: ["J", "E"],
      member_4: ["F", "C", "K"],
      member_5: ["I", "A"],
    });
    expect(DAILY_ROTATION[3]).toEqual({
      member_1: ["G", "B"],
      member_2: ["J", "E"],
      member_3: ["F", "C", "K"],
      member_4: ["I", "A"],
      member_5: ["H", "D"],
    });
    expect(DAILY_ROTATION[4]).toEqual({
      member_1: ["J", "E"],
      member_2: ["F", "C", "K"],
      member_3: ["I", "A"],
      member_4: ["H", "D"],
      member_5: ["G", "B"],
    });
  });

  it("computes local day of month in APP_TIMEZONE", () => {
    // 2026-03-02T03:00:00Z is 2026-03-01 19:00 PST in America/Los_Angeles
    const utcDate = new Date("2026-03-02T03:00:00.000Z");
    expect(getDayOfMonthInTimezone(utcDate, "America/Los_Angeles")).toBe(1);
    expect(getDayOfMonthInTimezone(utcDate, "UTC")).toBe(2);

    const daily = getDailyAssignments(utcDate, "America/Los_Angeles");
    expect(daily.dayOfMonth).toBe(1);
    expect(daily.dateIndex).toBe(1);
    expect(daily.assignments.member_1.map((c) => c.id)).toEqual(["I", "A"]);
  });
});

describe("Sequential tracker state transitions", () => {
  const queueOrder = ["member_2", "member_5", "member_3", "member_1", "member_4"];

  it("complete clears override_user_id and advances current_index mod 5", () => {
    const initial: TrackerState = {
      queueOrder,
      currentIndex: 4,
      overrideUserId: "member_1",
    };

    const result = applyTrackerAction(initial, "complete");
    expect(result.assignedUserId).toBe("member_1");
    expect(result.nextState).toEqual({
      queueOrder,
      currentIndex: 0,
      overrideUserId: null,
    });
    expect(result.effectiveCurrentUserId).toBe("member_2");
    expect(result.nextUserId).toBe("member_5");
  });

  it("skip clears override_user_id and advances current_index mod 5", () => {
    const initial: TrackerState = {
      queueOrder,
      currentIndex: 1,
      overrideUserId: "member_3",
    };

    const result = applyTrackerAction(initial, "skip");
    expect(result.assignedUserId).toBe("member_3");
    expect(result.nextState).toEqual({
      queueOrder,
      currentIndex: 2,
      overrideUserId: null,
    });
    expect(result.effectiveCurrentUserId).toBe("member_3");
    expect(result.nextUserId).toBe("member_1");
  });

  it("swap sets override_user_id without advancing current_index and preserves next user", () => {
    const initial: TrackerState = {
      queueOrder,
      currentIndex: 0,
      overrideUserId: null,
    };

    const result = applyTrackerAction(initial, "swap", "member_1");
    expect(result.assignedUserId).toBe("member_1");
    expect(result.nextState).toEqual({
      queueOrder,
      currentIndex: 0,
      overrideUserId: "member_1",
    });
    expect(result.effectiveCurrentUserId).toBe("member_1");
    expect(result.nextUserId).toBe("member_5");

    const view = getTrackerView(result.nextState);
    expect(view).toEqual({
      currentUserId: "member_1",
      nextUserId: "member_5",
      isSwapped: true,
    });
  });
});
