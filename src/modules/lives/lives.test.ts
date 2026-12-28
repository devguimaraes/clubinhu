import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import { liveChatMessages, liveReminders, savedPosts } from "@/db/schema";
import { sendLiveReminders } from "@/lib/live-reminders";
import { InMemoryEmailSender } from "@/lib/seams/email-sender";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import { createPost, setPostSaved } from "@/modules/community";
import { deleteUserAccountLgpd, exportUserData } from "@/modules/compliance";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import { minutes, seedMember, seedTopic, T0 } from "@/test/seed";
import {
  createLive,
  deleteLiveMessage,
  endLive,
  getCurrentLive,
  getLive,
  getMissedLive,
  hasLiveReminder,
  listLiveMessages,
  listReplays,
  type LiveInput,
  openLive,
  parseYoutubeId,
  postLiveMessage,
  reactToLive,
  setLiveReminder,
  updateLive,
} from "./index";

const VIDEO = "https://www.youtube.com/watch?v=abcdefghijk";
const admin = { userId: "chefe", role: "admin" } as const;
const ana = { userId: "ana", role: "member" } as const;

describe("lives", () => {
  let ctx: TestD1Context;
  let db: Database;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    await seedMember(db, "chefe", { role: "admin" });
    await seedMember(db, "ana");
    await seedMember(db, "bia");
  });
  afterEach(() => ctx.close());

  const schedule = (input: Partial<LiveInput> = {}) =>
    createLive(
      db,
      admin,
      {
        title: "Como cobrar",
        guestName: "Lia",
        startsAt: minutes(60),
        youtubeUrl: VIDEO,
        ...input,
      },
      T0
    );

  it("reads the id from every YouTube link format and nothing else", () => {
    for (const url of [
      VIDEO,
      `${VIDEO}&t=10s`,
      "https://youtu.be/abcdefghijk?si=x",
      "https://youtube.com/live/abcdefghijk",
      "https://www.youtube-nocookie.com/embed/abcdefghijk",
    ]) {
      expect(parseYoutubeId(url)).toBe("abcdefghijk");
    }
    for (const url of [
      "abcdefghijk",
      "https://youtube.com.evil.test/watch?v=abcdefghijk",
      "javascript:alert(1)",
      "https://youtu.be/curto",
      "https://www.youtube.com/@canal",
    ]) {
      expect(parseYoutubeId(url)).toBeNull();
    }
  });

  it("lets only admins run the schedule", async () => {
    await expect(
      createLive(db, ana, { title: "Oi eu", guestName: "Ana", startsAt: T0 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const live = await schedule();
    await expect(openLive(db, ana, live.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("needs a video to open and allows one live at a time", async () => {
    const first = await schedule({ youtubeUrl: "" });
    await expect(openLive(db, admin, first.id)).rejects.toThrow("link do YouTube");
    await updateLive(db, admin, first.id, {
      title: "Como cobrar",
      guestName: "Lia",
      startsAt: minutes(60),
      youtubeUrl: VIDEO,
    });
    await openLive(db, admin, first.id);
    const second = await schedule({ title: "Outra live" });
    await expect(openLive(db, admin, second.id)).rejects.toThrow("ainda está no ar");
    await endLive(db, admin, first.id);
    expect((await openLive(db, admin, second.id)).status).toBe("live");
  });

  it("shows what is on air, then what comes next, then the replays", async () => {
    const later = await schedule({ title: "Depois", startsAt: minutes(120) });
    const soon = await schedule({ title: "Antes" });
    expect((await getCurrentLive(db, T0))?.id).toBe(soon.id);
    await openLive(db, admin, later.id);
    expect((await getCurrentLive(db, T0))?.id).toBe(later.id);
    await endLive(db, admin, later.id);
    expect((await listReplays(db)).map((live) => live.id)).toEqual([later.id]);
    expect(await getCurrentLive(db, minutes(60 * 24))).toBeNull();

    // Seis horas depois do horario, sem ninguem abrir a sala, ela conta como perdida.
    expect(await getMissedLive(db, T0)).toBeNull();
    expect((await getMissedLive(db, minutes(60 * 24)))?.id).toBe(soon.id);
  });

  it("emails each reminder once, and retries the ones that failed", async () => {
    const live = await schedule();
    await setLiveReminder(db, "ana", live.id, true);
    await setLiveReminder(db, "ana", live.id, true);
    await setLiveReminder(db, "bia", live.id, true);
    await setLiveReminder(db, "bia", live.id, false);
    const email = new InMemoryEmailSender();
    const send = () => sendLiveReminders(db, email, live, "https://x.test");

    email.shouldFail = true;
    expect(await send()).toEqual({ sent: 0, failed: 1 });
    expect(await hasLiveReminder(db, "ana", live.id)).toBe(true);
    email.shouldFail = false;
    expect(await send()).toEqual({ sent: 1, failed: 0 });
    expect(await send()).toEqual({ sent: 0, failed: 0 });
    expect(email.sent).toHaveLength(1);
    expect(email.sent[0]?.text).toContain(`https://x.test/lives/${live.id}`);
  });

  it("opens the chat only while on air, and moderates it", async () => {
    const live = await schedule();
    await expect(postLiveMessage(db, "ana", live.id, "Oi")).rejects.toThrow(
      "live no ar"
    );
    await openLive(db, admin, live.id);
    await expect(postLiveMessage(db, "ana", live.id, "  ")).rejects.toThrow(
      "1 a 300"
    );
    const first = await postLiveMessage(db, "ana", live.id, " Oi ", minutes(1));
    const second = await postLiveMessage(db, "bia", live.id, "Eita", minutes(2));
    expect(
      (await listLiveMessages(db, live.id)).map((m) => [m.authorName, m.body])
    ).toEqual([
      ["ana", "Oi"],
      ["bia", "Eita"],
    ]);

    await expect(deleteLiveMessage(db, ana, second.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await deleteLiveMessage(db, ana, first.id);
    await deleteLiveMessage(db, admin, second.id);
    expect(await listLiveMessages(db, live.id)).toEqual([]);

    await reactToLive(db, live.id, "heart", 3);
    await reactToLive(db, live.id, "laugh", 1);
    expect(await getLive(db, live.id)).toMatchObject({
      heartCount: 3,
      laughCount: 1,
    });
    await endLive(db, admin, live.id);
    await expect(reactToLive(db, live.id, "heart", 1)).rejects.toThrow();
  });

  it("covers saved posts, reminders and chat in the LGPD export and deletion", async () => {
    await seedTopic(db);
    const post = await createPost(db, "bia", { topicId: "geral", body: "Oi" });
    await setPostSaved(db, "ana", post.id, true);
    const live = await schedule();
    await setLiveReminder(db, "ana", live.id, true);
    await openLive(db, admin, live.id);
    await postLiveMessage(db, "ana", live.id, "Cheguei");

    const exported = await exportUserData(db, "ana");
    expect(exported?.savedPosts.map((row) => row.postId)).toEqual([post.id]);
    expect(exported?.liveReminders).toHaveLength(1);
    expect(exported?.liveChatMessages[0]?.body).toBe("Cheguei");

    await deleteUserAccountLgpd(db, new InMemoryMediaStorage(), "ana");
    for (const table of [savedPosts, liveReminders, liveChatMessages]) {
      expect(await db.select().from(table)).toEqual([]);
    }

    await deleteUserAccountLgpd(db, new InMemoryMediaStorage(), "chefe");
    expect((await getLive(db, live.id))?.createdByAdminId).toBeNull();
  });
});
