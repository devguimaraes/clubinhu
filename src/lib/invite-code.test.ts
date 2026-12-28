import { describe, expect, it } from "vitest";
import { parseInvitationCode } from "@/lib/invite-code";

describe("parseInvitationCode", () => {
  it("accepts the bare code in any case, with stray spaces", () => {
    expect(parseInvitationCode("  abcd2345efgh ")).toBe("ABCD2345EFGH");
    expect(parseInvitationCode("abcd 2345 efgh")).toBe("ABCD2345EFGH");
  });

  it("takes the code out of a pasted link", () => {
    expect(
      parseInvitationCode("https://clube.test/convite/ABCD2345EFGH?utm=x")
    ).toBe("ABCD2345EFGH");
    expect(
      parseInvitationCode("Entra aí: clube.test/convite/abcd2345efgh")
    ).toBe("ABCD2345EFGH");
  });

  it("rejects text that cannot be a code", () => {
    expect(parseInvitationCode("")).toBeNull();
    expect(parseInvitationCode("abc")).toBeNull();
    expect(parseInvitationCode("https://clube.test/entrar")).toBeNull();
  });
});
