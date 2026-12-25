import { describe, expect, it } from "vitest";
import {
  activeMention,
  extractHandles,
  MAX_MENTIONS,
  splitMentions,
} from "./mentions";

describe("extractHandles", () => {
  it("finds handles next to punctuation, once each", () => {
    expect(
      extractHandles("@ana e (@bia_mkt), fala com @Ana. @caio-v @duda_!")
    ).toEqual(["ana", "bia_mkt", "caio-v", "duda"]);
  });

  it("ignores e-mails, links and names that are not handles", () => {
    expect(
      extractHandles("oi@ana.com https://x.com/@ana @joão @ab @@ana ana@ana")
    ).toEqual([]);
  });

  it("stops at the limit", () => {
    const text = Array.from({ length: 15 }, (_, i) => `@pessoa${i}`).join(" ");
    expect(extractHandles(text)).toHaveLength(MAX_MENTIONS);
  });
});

describe("splitMentions", () => {
  it("links only known people, using the current handle", () => {
    expect(
      splitMentions("Oi @Ana, viu @ninguem?", [
        { written: "ana", handle: "ana_nova" },
      ])
    ).toEqual([
      { kind: "text", text: "Oi " },
      { kind: "mention", text: "@Ana", handle: "ana_nova" },
      { kind: "text", text: ", viu @ninguem?" },
    ]);
  });
});

describe("activeMention", () => {
  it("follows the caret", () => {
    expect(activeMention("oi @an tudo", 6)).toEqual({ start: 3, query: "an" });
    expect(activeMention("oi @an tudo", 11)).toBeNull();
    expect(activeMention("oi@an", 5)).toBeNull();
    expect(activeMention("oi @", 4)).toBeNull();
  });
});
