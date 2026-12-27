import { describe, expect, it } from "vitest";
import { isProfileUrl, toProfileUrl } from "./profile-links";

describe("toProfileUrl", () => {
  it("completes a handle with the network address", () => {
    expect(toProfileUrl("instagram", " @bia.fontes ")).toBe(
      "https://www.instagram.com/bia.fontes"
    );
    expect(toProfileUrl("tiktok", "bia")).toBe("https://www.tiktok.com/@bia");
    expect(toProfileUrl("youtube", "@bia")).toBe("https://www.youtube.com/@bia");
    expect(toProfileUrl("linkedin", "josé-lima")).toBe(
      "https://www.linkedin.com/in/jos%C3%A9-lima"
    );
  });

  it("adds https to an address written without it", () => {
    expect(toProfileUrl("instagram", "instagram.com/bia")).toBe(
      "https://instagram.com/bia"
    );
    expect(toProfileUrl("website", "bia.com.br")).toBe("https://bia.com.br");
    expect(toProfileUrl("youtube", "youtube.com/@bia?x=1")).toBe(
      "https://youtube.com/@bia?x=1"
    );
  });

  it("keeps a full address and never rewrites another scheme", () => {
    expect(toProfileUrl("website", "http://bia.com")).toBe("http://bia.com");
    expect(toProfileUrl("instagram", "javascript:alert(1)")).toBe(
      "javascript:alert(1)"
    );
  });

  it("gives back what it does not understand", () => {
    expect(toProfileUrl("website", "@bia")).toBe("@bia");
    expect(toProfileUrl("instagram", "bia fontes")).toBe("bia fontes");
    expect(toProfileUrl("website", "bia@empresa.com")).toBe("bia@empresa.com");
  });
});

describe("isProfileUrl", () => {
  it("only accepts an address of the network itself", () => {
    expect(isProfileUrl("instagram", "https://www.instagram.com/bia")).toBe(true);
    expect(isProfileUrl("instagram", "https://instagram.com/bia")).toBe(true);
    expect(isProfileUrl("youtube", "https://youtu.be/abc")).toBe(true);
    expect(isProfileUrl("linkedin", "https://br.linkedin.com/in/bia")).toBe(true);
    expect(isProfileUrl("instagram", "https://exemplo.com/bia")).toBe(false);
    expect(isProfileUrl("instagram", "https://notinstagram.com/bia")).toBe(false);
    expect(isProfileUrl("instagram", "https://instagram.com.golpe.test/")).toBe(
      false
    );
  });

  it("accepts any http address as the own site, and no other scheme", () => {
    expect(isProfileUrl("website", "https://bia.com.br")).toBe(true);
    expect(isProfileUrl("website", "javascript:alert(1)")).toBe(false);
  });
});
