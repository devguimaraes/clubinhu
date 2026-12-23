import { describe, expect, it } from "vitest";
import {
  getAccessMode,
  getAuthEnv,
  getEmailEnv,
  getGiphyEnv,
  getPublicEnv,
  getR2Env,
} from "./env";

describe("env validation", () => {
  describe("ACCESS_MODE", () => {
    it("defaults to invite_only when undefined", () => {
      expect(getAccessMode({})).toBe("invite_only");
      expect(getPublicEnv({}).ACCESS_MODE).toBe("invite_only");
    });

    it("accepts invite_only and open", () => {
      expect(getAccessMode({ ACCESS_MODE: "invite_only" })).toBe("invite_only");
      expect(getAccessMode({ ACCESS_MODE: "open" })).toBe("open");
    });

    it("rejects invalid ACCESS_MODE values including empty string", () => {
      expect(() => getAccessMode({ ACCESS_MODE: "public" })).toThrow();
      expect(() => getAccessMode({ ACCESS_MODE: "" })).toThrow();
      expect(() => getAccessMode({ ACCESS_MODE: "INVITE_ONLY" })).toThrow();
    });
  });

  describe("publicEnv", () => {
    it("accepts http and https NEXT_PUBLIC_APP_URL", () => {
      expect(
        getPublicEnv({ NEXT_PUBLIC_APP_URL: "http://localhost:3000" })
          .NEXT_PUBLIC_APP_URL
      ).toBe("http://localhost:3000");
      expect(
        getPublicEnv({ NEXT_PUBLIC_APP_URL: "https://clubinhu.com.br" })
          .NEXT_PUBLIC_APP_URL
      ).toBe("https://clubinhu.com.br");
    });

    it("rejects non-http protocols on NEXT_PUBLIC_APP_URL", () => {
      expect(() =>
        getPublicEnv({ NEXT_PUBLIC_APP_URL: "javascript:alert(1)" })
      ).toThrow();
      expect(() =>
        getPublicEnv({ NEXT_PUBLIC_APP_URL: "data:text/html,hi" })
      ).toThrow();
    });

    it("treats empty NEXT_PUBLIC_APP_URL as undefined", () => {
      expect(
        getPublicEnv({ NEXT_PUBLIC_APP_URL: "" }).NEXT_PUBLIC_APP_URL
      ).toBeUndefined();
    });
  });

  describe("authEnv", () => {
    const validSecret = "a".repeat(32);

    it("validates minimum secret length and URL", () => {
      const parsed = getAuthEnv({
        BETTER_AUTH_SECRET: validSecret,
        BETTER_AUTH_URL: "https://clubinhu.com.br",
      });
      expect(parsed.BETTER_AUTH_SECRET).toBe(validSecret);
      expect(parsed.BETTER_AUTH_URL).toBe("https://clubinhu.com.br");
    });

    it("rejects short BETTER_AUTH_SECRET", () => {
      expect(() =>
        getAuthEnv({
          BETTER_AUTH_SECRET: "too-short",
          BETTER_AUTH_URL: "http://localhost:3000",
        })
      ).toThrow();
    });

    it("rejects whitespace-only BETTER_AUTH_SECRET and keys", () => {
      expect(() =>
        getAuthEnv({
          BETTER_AUTH_SECRET: " ".repeat(32),
          BETTER_AUTH_URL: "http://localhost:3000",
        })
      ).toThrow();
      expect(() => getGiphyEnv({ GIPHY_API_KEY: "   " })).toThrow();
      expect(() =>
        getR2Env({
          R2_ACCOUNT_ID: "   ",
          R2_ACCESS_KEY_ID: "key",
          R2_SECRET_ACCESS_KEY: "secret",
          R2_BUCKET_NAME: "clubinhu-media",
        })
      ).toThrow();
      expect(() =>
        getEmailEnv({
          RESEND_API_KEY: "re_test_key",
          EMAIL_FROM: "   ",
          ADMIN_ALERT_EMAIL: "admin@example.com",
        })
      ).toThrow();
    });

    it("requires both Google OAuth credentials when either is provided", () => {
      expect(() =>
        getAuthEnv({
          BETTER_AUTH_SECRET: validSecret,
          BETTER_AUTH_URL: "http://localhost:3000",
          GOOGLE_CLIENT_ID: "client-id",
        })
      ).toThrow();

      const withGoogle = getAuthEnv({
        BETTER_AUTH_SECRET: validSecret,
        BETTER_AUTH_URL: "http://localhost:3000",
        GOOGLE_CLIENT_ID: "client-id",
        GOOGLE_CLIENT_SECRET: "client-secret",
      });
      expect(withGoogle.GOOGLE_CLIENT_ID).toBe("client-id");
    });
  });

  describe("service env groups", () => {
    it("validates email env group", () => {
      const email = getEmailEnv({
        RESEND_API_KEY: "re_test_key",
        EMAIL_FROM: "Clubinhu <no-reply@example.com>",
        ADMIN_ALERT_EMAIL: "admin@example.com",
      });
      expect(email.ADMIN_ALERT_EMAIL).toBe("admin@example.com");

      expect(() =>
        getEmailEnv({
          RESEND_API_KEY: "re_test_key",
          EMAIL_FROM: "Clubinhu <no-reply@example.com>",
          ADMIN_ALERT_EMAIL: "not-an-email",
        })
      ).toThrow();
    });

    it("validates giphy env group", () => {
      expect(getGiphyEnv({ GIPHY_API_KEY: "giphy_test" }).GIPHY_API_KEY).toBe(
        "giphy_test"
      );
      expect(() => getGiphyEnv({ GIPHY_API_KEY: "" })).toThrow();
    });

    it("validates r2 env group", () => {
      const r2 = getR2Env({
        R2_ACCOUNT_ID: "acc",
        R2_ACCESS_KEY_ID: "key",
        R2_SECRET_ACCESS_KEY: "secret",
        R2_BUCKET_NAME: "clubinhu-media",
      });
      expect(r2.R2_BUCKET_NAME).toBe("clubinhu-media");

      expect(() =>
        getR2Env({
          R2_ACCOUNT_ID: "acc",
          R2_ACCESS_KEY_ID: "key",
          R2_SECRET_ACCESS_KEY: "",
          R2_BUCKET_NAME: "clubinhu-media",
        })
      ).toThrow();
    });
  });
});
