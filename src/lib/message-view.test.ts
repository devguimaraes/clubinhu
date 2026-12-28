import { describe, expect, it } from "vitest";
import { type ClientMessage, mergeWindow } from "./message-view";

const message = (n: number): ClientMessage => ({
  id: `m${n}`,
  isOwn: false,
  body: String(n),
  at: new Date(n * 1000).toISOString(),
});
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => message(from + index));
const ids = (messages: ClientMessage[]) => messages.map((item) => item.id);

describe("mergeWindow", () => {
  it("keeps the older pages already loaded when the window moves", () => {
    const merged = mergeWindow(range(1, 6), {
      messages: range(5, 8),
      hasOlder: true,
    });
    expect(ids(merged)).toEqual(ids(range(1, 8)));
  });

  it("drops what was deleted inside the window", () => {
    const merged = mergeWindow(range(1, 6), {
      messages: [message(4), message(6)],
      hasOlder: true,
    });
    expect(ids(merged)).toEqual(["m1", "m2", "m3", "m4", "m6"]);
  });

  it("trusts the server when the whole conversation fits", () => {
    expect(
      mergeWindow(range(1, 3), { messages: [], hasOlder: false })
    ).toEqual([]);
  });
});
