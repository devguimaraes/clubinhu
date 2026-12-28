import { describe, expect, it } from "vitest";
import { formatClock, formatDay, formatRelativeTime } from "./relative-time";

const NOW = Date.parse("2026-06-15T15:00:00Z");
const ago = (ms: number) =>
  formatRelativeTime(new Date(NOW - ms).toISOString(), NOW);

describe("formatRelativeTime", () => {
  it("uses the shortest unit and falls back to a date after a week", () => {
    expect(ago(-5_000)).toBe("agora");
    expect(ago(59_000)).toBe("agora");
    expect(ago(12 * 60_000)).toBe("12 min");
    expect(ago(3 * 3_600_000)).toBe("3 h");
    expect(ago(2 * 86_400_000)).toBe("2 d");
    expect(ago(10 * 86_400_000)).toBe("05/06");
    expect(ago(365 * 86_400_000)).toBe("15/06/2025");
  });
});

describe("formatDay", () => {
  // 01h30 do dia 1 em Sao Paulo.
  const now = Date.parse("2027-01-01T04:30:00Z");

  it("follows the day in Sao Paulo, not in UTC", () => {
    expect(formatDay("2027-01-01T03:10:00Z", now)).toBe("Hoje");
    expect(formatDay("2027-01-01T02:50:00Z", now)).toBe("Ontem");
    expect(formatDay("2026-12-12T15:00:00Z", now)).toBe(
      "12 de dezembro de 2026"
    );
    expect(formatClock("2027-01-01T02:50:00Z")).toBe("23:50");
  });
});
