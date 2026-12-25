import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import { users, waitlistEntries } from "@/db/schema";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import { deleteUserAccountLgpd, exportUserData } from "@/modules/compliance";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import {
  type AuthenticatedUser,
  inviteFromWaitlist,
  joinWaitlist,
  leaveWaitlist,
  listWaitlist,
  removeFromWaitlist,
  validatePublicInvitation,
} from "./index";

const T0 = new Date("2026-12-01T12:00:00Z");
const later = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);

describe("waitlist", () => {
  let ctx: TestD1Context;
  let db: Database;
  let admin: AuthenticatedUser;
  let member: AuthenticatedUser;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    const make = async (id: string, role: "admin" | "member") => {
      const [row] = await db
        .insert(users)
        .values({
          id,
          name: id,
          email: `${id}@clubinhu.test`,
          emailVerified: true,
          role,
          createdAt: T0,
          updatedAt: T0,
        })
        .returning();
      return row as AuthenticatedUser;
    };
    admin = await make("admin", "admin");
    member = await make("member", "member");
  });

  afterEach(() => ctx.close());

  const join = (name: string, email: string, now = T0) =>
    joinWaitlist(db, { name, email, consent: true }, now);

  it("normalizes the email and keeps the first place in line", async () => {
    const first = await join("Ana", "  Ana@Clubinhu.test ");
    await join("Bia", "bia@clubinhu.test", later(1));
    const again = await join("Outra Ana", "ana@clubinhu.test", later(2));

    expect(first.created?.email).toBe("ana@clubinhu.test");
    expect(again.created).toBeNull();
    expect((await listWaitlist(db, admin)).map((e) => e.name)).toEqual([
      "Ana",
      "Bia",
    ]);
  });

  it("requires consent and a valid email", async () => {
    await expect(
      joinWaitlist(db, { name: "Ana", email: "ana@clubinhu.test", consent: false })
    ).rejects.toThrow("Precisamos do seu ok");
    await expect(join("Ana", "ana")).rejects.toThrow("Confira o e-mail.");
    expect(await db.select().from(waitlistEntries)).toHaveLength(0);
  });

  it("invites with a single-use code and moves the person to the end", async () => {
    await join("Ana", "ana@clubinhu.test");
    await join("Bia", "bia@clubinhu.test", later(1));
    const [ana] = await listWaitlist(db, admin);
    const invite = await inviteFromWaitlist(db, admin, ana!.id);

    expect(await validatePublicInvitation(db, invite.code)).toMatchObject({
      valid: true,
    });
    const list = await listWaitlist(db, admin);
    expect(list.map((e) => e.name)).toEqual(["Bia", "Ana"]);
    expect(list[1]?.invitationCode).toBe(invite.code);
  });

  it("only lets admins read, invite and remove", async () => {
    const { created } = await join("Ana", "ana@clubinhu.test");
    const id = created!.id;
    await expect(listWaitlist(db, member)).rejects.toMatchObject({ status: 403 });
    await expect(inviteFromWaitlist(db, member, id)).rejects.toMatchObject({
      status: 403,
    });
    await expect(removeFromWaitlist(db, member, id)).rejects.toMatchObject({
      status: 403,
    });
    await removeFromWaitlist(db, admin, id);
    expect(await listWaitlist(db, admin)).toEqual([]);
  });

  it("erases the person who leaves", async () => {
    const { created } = await join("Ana", "ana@clubinhu.test");
    await join("Bia", "bia@clubinhu.test");
    await leaveWaitlist(db, created!.id);
    expect((await listWaitlist(db, admin)).map((e) => e.name)).toEqual(["Bia"]);
  });

  it("is part of the account export and deletion", async () => {
    await join("Membro", member.email);
    const exported = await exportUserData(db, member.id);
    expect(exported?.waitlistEntry?.email).toBe(member.email);

    await deleteUserAccountLgpd(db, new InMemoryMediaStorage(), member.id);
    expect(
      await db
        .select()
        .from(waitlistEntries)
        .where(eq(waitlistEntries.email, member.email))
    ).toHaveLength(0);
  });
});
