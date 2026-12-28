import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import { accessLogs, invitations, sessions, users } from "@/db/schema";
import { createAuth, INVITE_COOKIE_NAME } from "@/lib/auth";
import { EMAIL_CONFIRMED_PATH } from "@/lib/entry-paths";
import {
  type EmailMessage,
  InMemoryEmailSender,
} from "@/lib/seams/email-sender";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";

const ORIGIN = "https://clubinhu.test";
const ENV = {
  ACCESS_MODE: "invite_only",
  BETTER_AUTH_SECRET: "test-secret-with-at-least-32-characters-123456",
  BETTER_AUTH_URL: ORIGIN,
};
const PASSWORD = "senha-bem-comprida";
const CODE = "ABCD2345EFGH";

/** Guarda os cookies entre uma chamada e outra, como um navegador. */
class Browser {
  private readonly jar = new Map<string, string>();

  constructor(private readonly auth: ReturnType<typeof createAuth>) {}

  setCookie(name: string, value: string): void {
    this.jar.set(name, value);
  }

  private async send(request: Request): Promise<Response> {
    const response = await this.auth.handler(request);
    for (const header of response.headers.getSetCookie()) {
      const [pair = ""] = header.split(";");
      const at = pair.indexOf("=");
      const value = pair.slice(at + 1);
      if (value) {
        this.jar.set(pair.slice(0, at), value);
      } else {
        this.jar.delete(pair.slice(0, at));
      }
    }
    return response;
  }

  private headers(): Record<string, string> {
    return {
      origin: ORIGIN,
      cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "),
    };
  }

  post(path: string, body: unknown): Promise<Response> {
    return this.send(
      new Request(`${ORIGIN}/api/auth${path}`, {
        method: "POST",
        headers: { ...this.headers(), "content-type": "application/json" },
        body: JSON.stringify(body),
      })
    );
  }

  open(url: string): Promise<Response> {
    return this.send(new Request(url, { headers: this.headers() }));
  }

  async isSignedIn(): Promise<boolean> {
    const response = await this.open(`${ORIGIN}/api/auth/get-session`);
    return (await response.json()) !== null;
  }

  async pendingEmail(): Promise<unknown> {
    const response = await this.open(`${ORIGIN}/api/auth/pending-sign-up/status`);
    return ((await response.json()) as { email: unknown }).email;
  }
}

function linkOf(message: EmailMessage | undefined): string {
  const url = /https:\/\/\S+/.exec(message?.text ?? "")?.[0];
  if (!url) {
    throw new Error("E-mail sem link");
  }
  return url;
}

describe("account access by e-mail", () => {
  let ctx: TestD1Context;
  let db: Database;
  let mail: InMemoryEmailSender;
  let auth: ReturnType<typeof createAuth>;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    mail = new InMemoryEmailSender();
    auth = createAuth({ db, env: ENV, emailSender: mail });
    const now = new Date();
    await db.insert(users).values({
      id: "admin-1",
      name: "Rita",
      email: "admin@clubinhu.test",
      emailVerified: true,
      role: "admin",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(invitations).values({
      id: "convite-1",
      code: CODE,
      createdByAdminId: "admin-1",
      maxUses: 1,
      usesCount: 0,
      expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
      createdAt: now,
    });
  });

  afterEach(() => {
    ctx.close();
  });

  async function signUp(browser: Browser, email: string): Promise<Response> {
    browser.setCookie(INVITE_COOKIE_NAME, CODE);
    return browser.post("/sign-up/email", {
      name: email.split("@")[0],
      email,
      password: PASSWORD,
      callbackURL: EMAIL_CONFIRMED_PATH,
    });
  }

  async function usesCount(): Promise<number | undefined> {
    const [row] = await db
      .select({ uses: invitations.usesCount })
      .from(invitations)
      .where(eq(invitations.id, "convite-1"));
    return row?.uses;
  }

  it("signs the person in when they open the confirmation link", async () => {
    const browser = new Browser(auth);
    expect((await signUp(browser, "joana@clubinhu.test")).status).toBe(200);
    expect(await browser.isSignedIn()).toBe(false);

    const response = await browser.open(linkOf(mail.sent[0]));
    expect(response.headers.get("location")).toBe(EMAIL_CONFIRMED_PATH);
    expect(await browser.isSignedIn()).toBe(true);
    expect(await browser.pendingEmail()).toBeNull();
  });

  it("fixes a mistyped address without spending another invitation", async () => {
    const browser = new Browser(auth);
    await signUp(browser, "joana.erro@gmial.test");
    expect(await browser.pendingEmail()).toBe("joana.erro@gmial.test");
    expect(await usesCount()).toBe(1);

    const response = await browser.post("/pending-sign-up/change-email", {
      email: " Joana@Gmail.test ",
      callbackURL: EMAIL_CONFIRMED_PATH,
    });
    expect(response.status).toBe(200);
    expect(mail.sent.at(-1)?.to).toBe("joana@gmail.test");
    expect(await usesCount()).toBe(1);

    // O link que foi para o endereco errado nao abre mais nada.
    const oldLink = await new Browser(auth).open(linkOf(mail.sent[0]));
    expect(oldLink.headers.get("location")).toContain("error=");

    await browser.open(linkOf(mail.sent.at(-1)));
    expect(await browser.isSignedIn()).toBe(true);
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, "joana@gmail.test"));
    expect(user).toMatchObject({ emailVerified: true, name: "joana" });
  });

  it("only lets the browser that created the account change its address", async () => {
    await signUp(new Browser(auth), "joana@clubinhu.test");

    const stranger = new Browser(auth);
    expect(await stranger.pendingEmail()).toBeNull();
    const response = await stranger.post("/pending-sign-up/change-email", {
      email: "estranho@clubinhu.test",
      callbackURL: EMAIL_CONFIRMED_PATH,
    });
    expect(response.status).toBe(404);
    expect(mail.sent).toHaveLength(1);
  });

  it("stops accepting a new address after the confirmation", async () => {
    const browser = new Browser(auth);
    await signUp(browser, "joana@clubinhu.test");
    await browser.open(linkOf(mail.sent[0]));

    const response = await browser.post("/pending-sign-up/change-email", {
      email: "outra@clubinhu.test",
      callbackURL: EMAIL_CONFIRMED_PATH,
    });
    expect(response.status).toBe(404);
  });

  it("lets who knows the password pick up a pending account in another browser", async () => {
    await signUp(new Browser(auth), "joana@clubinhu.test");

    const other = new Browser(auth);
    const wrong = await other.post("/sign-in/email", {
      email: "joana@clubinhu.test",
      password: "senha-errada-mesmo",
    });
    expect(wrong.status).toBe(401);
    expect(await other.pendingEmail()).toBeNull();

    const right = await other.post("/sign-in/email", {
      email: "joana@clubinhu.test",
      password: PASSWORD,
    });
    expect(right.status).toBe(403);
    expect(await other.pendingEmail()).toBe("joana@clubinhu.test");
  });

  it("tells existing members by e-mail, with the same answer on screen", async () => {
    const browser = new Browser(auth);
    const response = await signUp(browser, "admin@clubinhu.test");
    expect(response.status).toBe(200);
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0]?.subject).toBe("Você já tem conta no Grupinho");
    expect(mail.sent[0]?.text).toContain(`${ORIGIN}/esqueci-senha`);
    expect(await usesCount()).toBe(0);

    // "Mandar de novo" responde igual ao de quem ainda vai confirmar.
    const resend = await browser.post("/send-verification-email", {
      email: "admin@clubinhu.test",
      callbackURL: EMAIL_CONFIRMED_PATH,
    });
    expect(resend.status).toBe(200);
    expect(await resend.json()).toEqual({ status: true });
    expect(mail.sent).toHaveLength(2);
    expect(mail.sent[1]?.subject).toBe("Você já tem conta no Grupinho");
  });

  it("answers a resend to an unknown address without sending anything", async () => {
    const response = await new Browser(auth).post("/send-verification-email", {
      email: "ninguem@clubinhu.test",
      callbackURL: EMAIL_CONFIRMED_PATH,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: true });
    expect(mail.sent).toHaveLength(0);
  });

  it("does not reveal that the corrected address belongs to someone else", async () => {
    const browser = new Browser(auth);
    await signUp(browser, "joana@clubinhu.test");
    const response = await browser.post("/pending-sign-up/change-email", {
      email: "admin@clubinhu.test",
      callbackURL: EMAIL_CONFIRMED_PATH,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sent: true });
    expect(mail.sent.at(-1)?.subject).toBe("Você já tem conta no Grupinho");
    // Recarregar a pagina tambem nao pode contar.
    expect(await browser.pendingEmail()).toBe("admin@clubinhu.test");

    const fixed = await browser.post("/pending-sign-up/change-email", {
      email: "joana.prado@clubinhu.test",
      callbackURL: EMAIL_CONFIRMED_PATH,
    });
    expect(fixed.status).toBe(200);
    expect(await browser.pendingEmail()).toBe("joana.prado@clubinhu.test");
    await browser.open(linkOf(mail.sent.at(-1)));
    expect(await browser.isSignedIn()).toBe(true);
  });

  it("keeps the corrected address when the e-mail fails, whoever owns it", async () => {
    const browser = new Browser(auth);
    await signUp(browser, "joana@clubinhu.test");
    mail.shouldFail = true;
    for (const email of ["admin@clubinhu.test", "joana.prado@clubinhu.test"]) {
      const response = await browser.post("/pending-sign-up/change-email", {
        email,
        callbackURL: EMAIL_CONFIRMED_PATH,
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ sent: false });
      expect(await browser.pendingEmail()).toBe(email);
    }

    mail.shouldFail = false;
    await browser.post("/send-verification-email", {
      email: "joana.prado@clubinhu.test",
      callbackURL: EMAIL_CONFIRMED_PATH,
    });
    await browser.open(linkOf(mail.sent.at(-1)));
    expect(await browser.isSignedIn()).toBe(true);
  });

  describe("forgotten password", () => {
    async function requestReset(browser: Browser, email: string) {
      return browser.post("/request-password-reset", {
        email,
        redirectTo: "/nova-senha",
      });
    }

    async function tokenFrom(browser: Browser): Promise<string> {
      const response = await browser.open(linkOf(mail.sent.at(-1)));
      const location = new URL(response.headers.get("location") ?? "", ORIGIN);
      expect(location.pathname).toBe("/nova-senha");
      return location.searchParams.get("token") ?? "";
    }

    it("changes the password once, signs out every session and logs it", async () => {
      const browser = new Browser(auth);
      await signUp(browser, "joana@clubinhu.test");
      await browser.open(linkOf(mail.sent[0]));

      const other = new Browser(auth);
      await requestReset(other, "joana@clubinhu.test");
      const token = await tokenFrom(other);
      const changed = await other.post("/reset-password", {
        token,
        newPassword: "outra-senha-comprida",
      });
      expect(changed.status).toBe(200);
      expect(await db.select().from(sessions)).toHaveLength(0);

      const again = await other.post("/reset-password", {
        token,
        newPassword: "mais-uma-senha-longa",
      });
      expect(again.status).toBe(400);

      const old = await other.post("/sign-in/email", {
        email: "joana@clubinhu.test",
        password: PASSWORD,
      });
      expect(old.status).toBe(401);
      const fresh = await other.post("/sign-in/email", {
        email: "joana@clubinhu.test",
        password: "outra-senha-comprida",
      });
      expect(fresh.status).toBe(200);

      const logs = await db.select().from(accessLogs);
      expect(logs.map((log) => log.action)).toContain("auth.password.reset");
    });

    it("also confirms the address, since the link only reaches its owner", async () => {
      const browser = new Browser(auth);
      await signUp(browser, "joana@clubinhu.test");
      await requestReset(browser, "joana@clubinhu.test");
      await browser.post("/reset-password", {
        token: await tokenFrom(browser),
        newPassword: "outra-senha-comprida",
      });
      const [user] = await db
        .select({ verified: users.emailVerified })
        .from(users)
        .where(eq(users.email, "joana@clubinhu.test"));
      expect(user?.verified).toBe(true);
    });

    it("answers the same for an unknown address and sends nothing", async () => {
      const browser = new Browser(auth);
      const known = await requestReset(browser, "admin@clubinhu.test");
      const unknown = await requestReset(browser, "ninguem@clubinhu.test");
      expect(unknown.status).toBe(known.status);
      expect(await unknown.json()).toEqual(await known.json());
      expect(mail.sent.map((message) => message.to)).toEqual([
        "admin@clubinhu.test",
      ]);
    });

    it("refuses to send the person to another site", async () => {
      const response = await new Browser(auth).post("/request-password-reset", {
        email: "admin@clubinhu.test",
        redirectTo: "https://outro.test/nova-senha",
      });
      expect(response.status).toBe(403);
      expect(mail.sent).toHaveLength(0);
    });
  });

  it("caps how many account e-mails one person can receive per hour", async () => {
    const browser = new Browser(auth);
    for (let index = 0; index < 12; index++) {
      await browser.post("/request-password-reset", {
        email: "admin@clubinhu.test",
        redirectTo: "/nova-senha",
      });
    }
    expect(mail.sent.length).toBeLessThanOrEqual(8);
  });
});
