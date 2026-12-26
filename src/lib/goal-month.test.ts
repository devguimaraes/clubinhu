import { describe, expect, it } from "vitest";
import {
  closingReminderMs,
  firstGoalWeek,
  goalMonth,
  goalWeek,
  monthName,
  openGoalMonths,
  shiftMonth,
  weekEndDay,
  weekReminderMs,
} from "./goal-month";

const at = (iso: string) => new Date(iso);

describe("goal month", () => {
  it("follows the calendar of Sao Paulo, not UTC", () => {
    expect(goalMonth(at("2027-01-01T02:59:00Z"))).toBe("2026-12");
    expect(goalMonth(at("2027-01-01T03:00:00Z"))).toBe("2027-01");
  });

  it("splits any month into four weeks", () => {
    const week = (day: string) => goalWeek(at(`2027-01-${day}T15:00:00Z`));
    expect(["01", "07", "08", "14", "15", "21", "22", "31"].map(week)).toEqual([
      1, 1, 2, 2, 3, 3, 4, 4,
    ]);
  });

  it("knows the last day of each week", () => {
    expect(weekEndDay("2027-01", 2)).toBe(14);
    expect(weekEndDay("2027-01", 4)).toBe(31);
    expect(weekEndDay("2027-02", 4)).toBe(28);
  });

  it("opens the next month in the last week", () => {
    expect(openGoalMonths(at("2026-12-21T15:00:00Z"))).toEqual(["2026-12"]);
    expect(openGoalMonths(at("2026-12-22T15:00:00Z"))).toEqual([
      "2026-12",
      "2027-01",
    ]);
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
  });

  it("starts the week count when the goal starts", () => {
    expect(firstGoalWeek("2027-01", at("2027-01-16T15:00:00Z"))).toBe(3);
    // Combinada antes de o mes comecar.
    expect(firstGoalWeek("2027-01", at("2026-12-29T15:00:00Z"))).toBe(1);
  });

  it("reminds at 9h of the fifth day and of the first day after", () => {
    expect(new Date(weekReminderMs("2027-01", 2)).toISOString()).toBe(
      "2027-01-12T12:00:00.000Z"
    );
    expect(new Date(closingReminderMs("2026-12")).toISOString()).toBe(
      "2027-01-01T12:00:00.000Z"
    );
  });

  it("only names the year when the month could be mistaken", () => {
    const now = at("2027-01-10T15:00:00Z");
    expect(monthName("2027-01", now)).toBe("janeiro");
    expect(monthName("2026-12", now)).toBe("dezembro");
    expect(monthName("2026-11", now)).toBe("novembro de 2026");
  });
});
