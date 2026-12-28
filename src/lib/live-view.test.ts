import { describe, expect, it } from "vitest";
import {
  formatLiveDayInline,
  formatLiveWhen,
  formatLiveWhenInline,
  isLiveLate,
} from "./live-view";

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

  it("fits in the middle of a sentence", () => {
    expect(formatLiveWhenInline(new Date("2026-12-02T23:00:00Z"), now)).toBe(
      "amanhã, 20h"
    );
    const day = (iso: string) => formatLiveDayInline(new Date(iso), now);
    expect(day("2026-12-02T03:00:00Z")).toBe("amanhã");
    expect(day("2027-01-12T03:00:00Z")).toMatch(/^em 12 de janeiro/);
  });
});

describe("isLiveLate", () => {
  const startsAt = new Date("2026-12-02T23:00:00Z");

  it("is late from the start time until the room opens", () => {
    const before = new Date(startsAt.getTime() - 1);
    expect(isLiveLate({ status: "scheduled", startsAt }, before)).toBe(false);
    expect(isLiveLate({ status: "scheduled", startsAt }, startsAt)).toBe(true);
    expect(isLiveLate({ status: "live", startsAt }, startsAt)).toBe(false);
  });
});
