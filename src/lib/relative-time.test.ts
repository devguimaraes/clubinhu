import { describe, expect, it } from "vitest";
import { formatRelativeTime } from "./relative-time";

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
