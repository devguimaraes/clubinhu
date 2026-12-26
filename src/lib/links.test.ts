import { describe, expect, it } from "vitest";
import { extractFirstHttpUrl, hasLink, splitLinks } from "./links";

const linksOf = (text: string) =>
  splitLinks(text).filter((segment) => segment.kind === "link");

describe("splitLinks", () => {
  it("keeps the text around the link and leaves punctuation out", () => {
    expect(splitLinks("Veja https://www.exemplo.com/a, vale (muito).")).toEqual([
      { kind: "text", text: "Veja " },
      { kind: "link", text: "exemplo.com/a", href: "https://www.exemplo.com/a" },
      { kind: "text", text: ", vale (muito)." },
    ]);
  });

  it("shortens the label and keeps the whole address", () => {
    const href = `https://exemplo.com/${"palavra-".repeat(20)}fim`;
    const [link] = linksOf(href);
    expect(link?.text).toHaveLength(30);
    expect(link?.text).toMatch(/^exemplo\.com\/palavra-.*…$/);
    expect(link).toMatchObject({ href });
  });

  it("keeps parentheses that belong to the address", () => {
    const href = "https://pt.wikipedia.org/wiki/Marca_(empresa)";
    expect(linksOf(`(${href})`)).toMatchObject([{ href }]);
  });

  it("shows the real domain when the address tries to hide it", () => {
    expect(linksOf("https://banco.com@golpe.com/entrar")).toMatchObject([
      { text: "golpe.com/entrar" },
    ]);
  });

  it("never turns other schemes or broken addresses into links", () => {
    for (const text of [
      "javascript:alert(1)",
      "data:text/html,oi",
      "ftp://exemplo.com",
      "https://",
      "http://[",
      "sem link",
    ]) {
      expect(splitLinks(text)).toEqual([{ kind: "text", text }]);
      expect(hasLink(text)).toBe(false);
    }
  });
});

describe("extractFirstHttpUrl", () => {
  it("returns the first address, without the end of the sentence", () => {
    expect(
      extractFirstHttpUrl("Leia https://a.com/x?y=1. Depois https://b.com")
    ).toBe("https://a.com/x?y=1");
    expect(extractFirstHttpUrl("nada aqui")).toBeNull();
  });
});
