import { describe, expect, it } from "vitest";
import { formatMonthYear } from "./presentation";

describe("formatMonthYear", () => {
  it("uses the short month without the period", () => {
    expect(formatMonthYear("2026-12-25T12:00:00Z")).toBe("dez 2026");
  });

  it("follows the Sao Paulo calendar at the turn of the month", () => {
    expect(formatMonthYear(new Date("2027-01-01T01:00:00Z"))).toBe("dez 2026");
  });
});
