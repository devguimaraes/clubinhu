import { describe, expect, it } from "vitest";
import { SHARE_QUOTE_MAX, shareQuote } from "./share-quote";

describe("shareQuote", () => {
  it("joins paragraphs and shortens links to the domain", () => {
    expect(
      shareQuote("Olha isso.\n\n  https://www.exemplo.com/a/b?c=1 vale a pena")
    ).toBe("Olha isso. exemplo.com vale a pena");
  });

  it("cuts on a word and never goes over the limit", () => {
    const quote = shareQuote("palavra comprida, ".repeat(40));
    expect(Array.from(quote).length).toBeLessThanOrEqual(SHARE_QUOTE_MAX);
    expect(quote).toMatch(/(palavra|comprida)…$/);
  });

  it("keeps emoji whole", () => {
    expect(shareQuote("😀".repeat(200), 10)).toBe(`${"😀".repeat(9)}…`);
  });
});
