import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import { MESSAGE_MAX } from "@/db/constants";
import {
  conversations,
  directMessages,
  memberBlocks,
  messageReports,
  profiles,
} from "@/db/schema";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import { deleteUserAccountLgpd, exportUserData } from "@/modules/compliance";
import {
  countOpenReports,
  createReport,
  listOpenReports,
  resolveReport,
  suspendUser,
} from "@/modules/moderation";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import { minutes, seedMember, T0 } from "@/test/seed";
import {
  deleteOwnMessage,
  getRoom,
  getRoomSince,
  getUnreadMessages,
  listConversations,
  listOlderMessages,
  markConversationSeen,
  MESSAGE_WINDOW,
  sendMessage,
  setMemberBlocked,
} from "./index";

const admin = { userId: "chefe", role: "admin" } as const;
const page = { limit: 10, offset: 0 };

describe("mensagens diretas", () => {
  let ctx: TestD1Context;
  let db: Database;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    await seedMember(db, "chefe", { role: "admin" });
    for (const id of ["ana", "bia", "caio"]) {
      await seedMember(db, id);
    }
  });
  afterEach(() => ctx.close());

  const send = (from: string, to: string, body: string, at = 0) =>
    sendMessage(db, from, to, body, minutes(at));
  const bodies = async (viewer: string, other: string) =>
    (await getRoom(db, viewer, other)).messages.map((item) => item.body);

  it("keeps one conversation per pair, whoever writes first", async () => {
    await send("bia", "ana", "  Oi!  ", 1);
    await send("ana", "bia", "Oi, Bia", 2);

    expect(await db.select().from(conversations)).toHaveLength(1);
    expect(await bodies("ana", "bia")).toEqual(["Oi!", "Oi, Bia"]);
    expect(await bodies("bia", "ana")).toEqual(["Oi!", "Oi, Bia"]);
  });

  it("shows nothing of a conversation to anyone outside it", async () => {
    await send("ana", "bia", "Só entre nós");

    expect(await bodies("caio", "ana")).toEqual([]);
    expect(await bodies("chefe", "ana")).toEqual([]);
    expect((await listConversations(db, "caio", page)).items).toEqual([]);
    expect((await getUnreadMessages(db, "caio")).count).toBe(0);
  });

  it("refuses empty, oversized, self-addressed and unreachable messages", async () => {
    await expect(send("ana", "bia", "   ")).rejects.toMatchObject({ status: 400 });
    await expect(
      send("ana", "bia", "a".repeat(MESSAGE_MAX + 1))
    ).rejects.toMatchObject({ status: 400 });
    await expect(send("ana", "ana", "Oi")).rejects.toMatchObject({ status: 400 });
    await expect(send("ana", "ninguem", "Oi")).rejects.toMatchObject({
      status: 404,
    });
    await db.delete(profiles).where(eq(profiles.userId, "caio"));
    await expect(send("caio", "ana", "Oi")).rejects.toMatchObject({
      status: 403,
    });
    expect(await db.select().from(conversations)).toEqual([]);
  });

  it("counts conversations with news, not messages, and names the latest", async () => {
    await send("bia", "ana", "um", 1);
    await send("bia", "ana", "dois", 2);
    await send("caio", "ana", "três", 3);

    expect(await getUnreadMessages(db, "ana")).toEqual({
      count: 2,
      from: "caio",
      lastAt: minutes(3).getTime(),
    });
    expect((await getUnreadMessages(db, "bia")).count).toBe(0);
  });

  it("clears the news on reading or replying, and never unreads", async () => {
    await send("bia", "ana", "um", 1);
    await send("bia", "ana", "dois", 2);
    await markConversationSeen(db, "ana", "bia", minutes(1));
    expect((await getUnreadMessages(db, "ana")).count).toBe(1);

    await markConversationSeen(db, "ana", "bia", minutes(2));
    await markConversationSeen(db, "ana", "bia", minutes(1));
    expect((await getUnreadMessages(db, "ana")).count).toBe(0);

    await send("bia", "ana", "três", 3);
    await send("ana", "bia", "resposta", 4);
    expect((await getUnreadMessages(db, "ana")).count).toBe(0);
    expect((await getUnreadMessages(db, "bia")).count).toBe(1);
  });

  it("lists conversations by the latest message, with a preview", async () => {
    await send("ana", "bia", "para a Bia", 1);
    await send("caio", "ana", "para a Ana", 2);
    await send("ana", "bia", "de novo", 3);

    const { items, hasMore } = await listConversations(db, "ana", page);
    expect(
      items.map((item) => [
        item.member.handle,
        item.lastMessage.body,
        item.lastMessage.isOwn,
        item.isUnread,
      ])
    ).toEqual([
      ["bia", "de novo", true, false],
      ["caio", "para a Ana", false, true],
    ]);
    expect(hasMore).toBe(false);
    expect(
      (await listConversations(db, "ana", { limit: 1, offset: 0 })).hasMore
    ).toBe(true);
  });

  it("answers null while nothing changed, and notices sending, deleting and blocking", async () => {
    const message = await send("ana", "bia", "Oi", 1);
    const seen = [(await getRoom(db, "bia", "ana")).revision];
    const changed = async () => {
      const room = await getRoomSince(db, "bia", "ana", seen.at(-1)!);
      expect(room).not.toBeNull();
      seen.push(room?.revision ?? 0);
      expect(await getRoomSince(db, "bia", "ana", seen.at(-1)!)).toBeNull();
    };

    expect(await getRoomSince(db, "bia", "ana", seen[0]!)).toBeNull();
    await send("ana", "bia", "Tudo bem?", 2);
    await changed();
    await deleteOwnMessage(db, "ana", message.id);
    await changed();
    await setMemberBlocked(db, "ana", "bia", true);
    await changed();
  });

  it("loads older messages in pages, even with equal times", async () => {
    const total = MESSAGE_WINDOW + 5;
    for (let index = 0; index < total; index += 1) {
      await send("ana", "bia", `m${index}`, Math.floor(index / 3));
    }
    const room = await getRoom(db, "bia", "ana");
    expect(room.messages).toHaveLength(MESSAGE_WINDOW);
    expect(room.hasOlder).toBe(true);

    const first = room.messages[0]!;
    const older = await listOlderMessages(db, "bia", "ana", {
      at: first.createdAt,
      id: first.id,
    });
    expect(older.hasOlder).toBe(false);
    const ids = [...older.messages, ...room.messages].map((item) => item.id);
    expect(new Set(ids).size).toBe(total);
  });

  it("lets only the author delete, for both sides", async () => {
    const message = await send("ana", "bia", "Errei", 1);
    await expect(deleteOwnMessage(db, "bia", message.id)).rejects.toMatchObject({
      status: 404,
    });
    await deleteOwnMessage(db, "ana", message.id);
    expect(await bodies("bia", "ana")).toEqual([]);
    expect((await listConversations(db, "bia", page)).items).toEqual([]);
    expect((await getUnreadMessages(db, "bia")).count).toBe(0);
  });

  it("stops both sides after a block, without telling who blocked", async () => {
    await send("ana", "bia", "Oi", 1);
    await setMemberBlocked(db, "bia", "ana", true);

    await expect(send("ana", "bia", "Ei")).rejects.toThrow(
      "Não dá para mandar mensagem para esta pessoa."
    );
    await expect(send("bia", "ana", "Ei")).rejects.toThrow("Desbloqueie");
    expect(await getRoom(db, "ana", "bia")).toMatchObject({
      canWrite: false,
      blockedByMe: false,
    });
    expect(await getRoom(db, "bia", "ana")).toMatchObject({
      canWrite: false,
      blockedByMe: true,
    });

    // Quem foi bloqueado nao desfaz o bloqueio do outro.
    await setMemberBlocked(db, "ana", "bia", false);
    await expect(send("ana", "bia", "Ei")).rejects.toMatchObject({ status: 403 });
    await setMemberBlocked(db, "bia", "ana", false);
    await send("ana", "bia", "Voltei", 5);
  });

  it("hides a suspended member and refuses new messages", async () => {
    await send("bia", "ana", "Oi", 1);
    await suspendUser(db, admin, { targetUserId: "bia", reason: "Spam repetido" });

    expect((await listConversations(db, "ana", page)).items).toEqual([]);
    expect((await getUnreadMessages(db, "ana")).count).toBe(0);
    await expect(send("ana", "bia", "Oi?")).rejects.toMatchObject({ status: 404 });
  });

  describe("denuncia", () => {
    const report = (who: string, targetId: string) =>
      createReport(db, who, {
        targetType: "message",
        targetId,
        reasonCategory: "harassment",
        details: "Passou do limite.",
      });

    it("accepts only the person who received the message", async () => {
      const message = await send("ana", "bia", "Grosseria", 1);
      for (const who of ["ana", "caio", "chefe"]) {
        await expect(report(who, message.id)).rejects.toMatchObject({
          status: 404,
        });
      }
      await report("bia", message.id);
      expect(await countOpenReports(db)).toBe(1);
    });

    it("shows the admin a copy even after the author deletes it", async () => {
      const message = await send("ana", "bia", "Grosseria", 1);
      await report("bia", message.id);
      await deleteOwnMessage(db, "ana", message.id);

      expect(await listOpenReports(db, admin)).toMatchObject([
        {
          targetType: "message",
          targetPreview: "Grosseria",
          targetExists: false,
          targetAuthorHandle: "ana",
        },
      ]);
    });

    it("copies a reported profile and leaves the removal to a suspension", async () => {
      const reportProfile = (who: string) =>
        createReport(db, who, {
          targetType: "profile",
          targetId: "ana",
          reasonCategory: "inappropriate",
        });
      await expect(reportProfile("ana")).rejects.toMatchObject({ status: 404 });
      const { report: open } = await reportProfile("bia");

      const [queued] = await listOpenReports(db, admin);
      expect(queued).toMatchObject({
        targetType: "profile",
        targetExists: true,
        targetAuthorHandle: "ana",
      });
      expect(queued?.targetPreview).toContain("(@ana)");
      await expect(
        resolveReport(db, admin, open.id, { resolution: "resolved_removed" })
      ).rejects.toMatchObject({ status: 400 });
      await resolveReport(db, admin, open.id, {
        resolution: "resolved_dismissed",
      });
      expect(await countOpenReports(db)).toBe(0);
    });

    it("removes the message, or drops the copy when dismissed", async () => {
      const bad = await send("ana", "bia", "Grosseria", 1);
      const fine = await send("ana", "bia", "Bom dia", 2);
      const first = await report("bia", bad.id);
      const second = await report("bia", fine.id);

      await resolveReport(db, admin, first.report.id, {
        resolution: "resolved_removed",
      });
      expect(await bodies("bia", "ana")).toEqual(["Bom dia"]);
      await expect(
        resolveReport(db, admin, first.report.id, {
          resolution: "resolved_dismissed",
        })
      ).rejects.toMatchObject({ status: 409 });

      await resolveReport(db, admin, second.report.id, {
        resolution: "resolved_dismissed",
      });
      const [row] = await db
        .select({ body: messageReports.body })
        .from(messageReports)
        .where(eq(messageReports.id, second.report.id));
      expect(row?.body).toBe("");
      expect(await bodies("bia", "ana")).toEqual(["Bom dia"]);
      expect(await countOpenReports(db)).toBe(0);
    });
  });

  it("exports only what the person wrote and deletes with the account", async () => {
    await send("ana", "bia", "Minha", 1);
    const received = await send("bia", "ana", "Dela", 2);
    await createReport(db, "ana", {
      targetType: "message",
      targetId: received.id,
      reasonCategory: "spam",
    });
    await setMemberBlocked(db, "ana", "bia", true);

    const data = await exportUserData(db, "ana", T0);
    expect(data?.directMessages.map((item) => item.body)).toEqual(["Minha"]);
    expect(data?.memberBlocks).toHaveLength(1);
    expect(data?.messageReports).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain("Dela");

    // A copia do texto denunciado sai com a conta de quem escreveu.
    await deleteUserAccountLgpd(db, new InMemoryMediaStorage(), "bia");
    expect(await db.select().from(conversations)).toEqual([]);
    expect(await db.select().from(directMessages)).toEqual([]);
    expect(await db.select().from(memberBlocks)).toEqual([]);
    expect(await db.select().from(messageReports)).toEqual([]);
  });
});
