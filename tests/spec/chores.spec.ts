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
      aditya: ["F", "C", "K"],
      kushagra: ["I", "A"],
      himanshu: ["H", "D"],
      krishna: ["G", "B"],
      nitish: ["J", "E"],
    });
    expect(DAILY_ROTATION[1]).toEqual({
      aditya: ["I", "A"],
      kushagra: ["H", "D"],
      himanshu: ["G", "B"],
      krishna: ["J", "E"],
      nitish: ["F", "C", "K"],
    });
    expect(DAILY_ROTATION[2]).toEqual({
      aditya: ["H", "D"],
      kushagra: ["G", "B"],
      himanshu: ["J", "E"],
      krishna: ["F", "C", "K"],
      nitish: ["I", "A"],
    });
    expect(DAILY_ROTATION[3]).toEqual({
      aditya: ["G", "B"],
      kushagra: ["J", "E"],
      himanshu: ["F", "C", "K"],
      krishna: ["I", "A"],
      nitish: ["H", "D"],
    });
    expect(DAILY_ROTATION[4]).toEqual({
      aditya: ["J", "E"],
      kushagra: ["F", "C", "K"],
      himanshu: ["I", "A"],
      krishna: ["H", "D"],
      nitish: ["G", "B"],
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
    expect(daily.assignments.aditya.map((c) => c.id)).toEqual(["I", "A"]);
  });
});

describe("Sequential tracker state transitions", () => {
  const queueOrder = ["kushagra", "nitish", "himanshu", "aditya", "krishna"];

  it("complete clears override_user_id and advances current_index mod 5", () => {
    const initial: TrackerState = {
      queueOrder,
      currentIndex: 4,
      overrideUserId: "aditya",
    };

    const result = applyTrackerAction(initial, "complete");
    expect(result.assignedUserId).toBe("aditya");
    expect(result.nextState).toEqual({
      queueOrder,
      currentIndex: 0,
      overrideUserId: null,
    });
    expect(result.effectiveCurrentUserId).toBe("kushagra");
    expect(result.nextUserId).toBe("nitish");
  });

  it("skip clears override_user_id and advances current_index mod 5", () => {
    const initial: TrackerState = {
      queueOrder,
      currentIndex: 1,
      overrideUserId: "himanshu",
    };

    const result = applyTrackerAction(initial, "skip");
    expect(result.assignedUserId).toBe("himanshu");
    expect(result.nextState).toEqual({
      queueOrder,
      currentIndex: 2,
      overrideUserId: null,
    });
    expect(result.effectiveCurrentUserId).toBe("himanshu");
    expect(result.nextUserId).toBe("aditya");
  });

  it("swap sets override_user_id without advancing current_index and preserves next user", () => {
    const initial: TrackerState = {
      queueOrder,
      currentIndex: 0,
      overrideUserId: null,
    };

    const result = applyTrackerAction(initial, "swap", "aditya");
    expect(result.assignedUserId).toBe("aditya");
    expect(result.nextState).toEqual({
      queueOrder,
      currentIndex: 0,
      overrideUserId: "aditya",
    });
    expect(result.effectiveCurrentUserId).toBe("aditya");
    expect(result.nextUserId).toBe("nitish");

    const view = getTrackerView(result.nextState);
    expect(view).toEqual({
      currentUserId: "aditya",
      nextUserId: "nitish",
      isSwapped: true,
    });
  });
});
