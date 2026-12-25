import { describe, expect, it } from "vitest";
import { formatLiveWhen } from "./live-view";

describe("formatLiveWhen", () => {
  const now = new Date("2026-12-02T01:00:00Z"); // 22h do dia 1 em Sao Paulo

  it("uses the São Paulo calendar day", () => {
    expect(formatLiveWhen(new Date("2026-12-02T02:30:00Z"), now)).toBe(
      "Hoje, 23h30"
    );
    expect(formatLiveWhen(new Date("2026-12-02T23:00:00Z"), now)).toBe(
      "Amanhã, 20h"
    );
    expect(formatLiveWhen(new Date("2027-01-12T23:00:00Z"), now)).toMatch(
      /^12 de janeiro.*, 20h$/
    );
  });
});
