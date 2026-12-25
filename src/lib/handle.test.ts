import { describe, expect, it } from "vitest";
import { suggestHandle } from "./handle";

describe("suggestHandle", () => {
  it("drops accents, spaces and symbols", () => {
    expect(suggestHandle("João D'Ávila Nº 2")).toBe("joaodavilan2");
    expect(suggestHandle("  ")).toBe("");
    expect(suggestHandle("a".repeat(60))).toHaveLength(30);
  });
});
