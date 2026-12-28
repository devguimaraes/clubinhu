import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import { goalPairs, goals, suspensions } from "@/db/schema";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import { deleteUserAccountLgpd, exportUserData } from "@/modules/compliance";
import { setMemberBlocked } from "@/modules/messages";
import {
  createReport,
  listOpenReports,
  resolveReport,
} from "@/modules/moderation";
import { listNotices } from "@/modules/notices";
import { seedMember } from "@/test/seed";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import {
  answerInvite,
  cancelInvite,
  checkIn,
  closeGoal,
  deleteOwnGoal,
  endPairsBetween,
  getGoalBoard,
  invitePartner,
  leavePair,
  listClubGoals,
  listPastGoals,
  pickGoalMonth,
  saveGoal,
} from "./index";

const DEC = "2026-12";
const JAN = "2027-01";
const day = (iso: string) => new Date(`${iso}T15:00:00Z`);
const DAY_2 = day("2026-12-02");

describe("goals", () => {
  let ctx: TestD1Context;
  let db: Database;

  beforeEach(async () => {
    ctx = await createTestD1();
    db = createDb(ctx.d1);
    for (const id of ["ana", "bia", "caio"]) {
      await seedMember(db, id);
    }
    await seedMember(db, "chefe", { role: "admin" });
  });
  afterEach(() => ctx.close());

  const goal = (
    userId: string,
    visibility: "pair" | "club" = "pair",
    now = DAY_2,
    month = DEC
  ) =>
    saveGoal(db, userId, { month, body: `Meta de ${userId}`, visibility }, now);

  const board = (userId: string, month = DEC) =>
    getGoalBoard(db, userId, month);

  const clubGoals = (userId: string) =>
    listClubGoals(db, userId, {
      month: DEC,
      freeFirst: true,
      limit: 10,
      offset: 0,
    });

  async function pairUp(a: string, b: string, now = DAY_2) {
    await goal(a);
    await goal(b);
    await invitePartner(db, a, { memberId: b, month: DEC }, now);
    const [invite] = (await board(b)).invites;
    await answerInvite(db, b, { inviteId: invite!.id, accept: true }, now);
  }

  const events = async (userId: string, now: Date) =>
    (await listNotices(db, userId, now)).flatMap((notice) =>
      notice.kind === "goal"
        ? [`${notice.actor.id} ${notice.event}`]
        : notice.kind === "goalReminder"
          ? [notice.isClosing ? "closing" : "week"]
          : []
    );

  it("keeps one goal per month and only in an open month", async () => {
    await goal("ana");
    await saveGoal(
      db,
      "ana",
      { month: DEC, body: "  Fechar dois clientes ", visibility: "club" },
      DAY_2
    );
    expect((await board("ana")).mine).toMatchObject({
      body: "Fechar dois clientes",
      visibility: "club",
      firstWeek: 1,
    });
    expect(await db.$count(goals)).toBe(1);

    await expect(goal("ana", "pair", DAY_2, JAN)).rejects.toThrow(
      "não estão abertas"
    );
    await expect(goal("ana", "pair", DAY_2, "2026-11")).rejects.toThrow(
      "não estão abertas"
    );
    await goal("ana", "pair", day("2026-12-26"), JAN);
    expect((await board("ana", JAN)).mine?.firstWeek).toBe(1);
  });

  it("shows the invited person the goal, and pairs them when accepted", async () => {
    await goal("ana");
    await expect(
      invitePartner(db, "bia", { memberId: "ana", month: DEC }, DAY_2)
    ).rejects.toThrow("Crie a sua meta");
    await invitePartner(db, "ana", { memberId: "bia", month: DEC }, DAY_2);

    const received = await board("bia");
    expect(received.invites).toMatchObject([
      { member: { userId: "ana" }, body: "Meta de ana" },
    ]);
    expect(received.partner).toBeNull();
    expect((await board("ana")).sentInvite?.member.userId).toBe("bia");
    expect(await events("bia", DAY_2)).toEqual(["ana invited"]);

    const inviteId = received.invites[0]!.id;
    await expect(
      answerInvite(db, "bia", { inviteId, accept: true }, DAY_2)
    ).rejects.toThrow("Crie a sua meta");
    await expect(
      answerInvite(db, "caio", { inviteId, accept: true }, DAY_2)
    ).rejects.toThrow("não vale mais");

    await goal("bia");
    await answerInvite(db, "bia", { inviteId, accept: true }, DAY_2);
    expect((await board("ana")).partner).toMatchObject({
      member: { userId: "bia" },
      goal: { body: "Meta de bia" },
    });
    expect((await board("bia")).partner?.member.userId).toBe("ana");
    expect(await events("ana", DAY_2)).toEqual(["bia accepted"]);
  });

  it("pairs right away when both invite each other", async () => {
    await goal("ana");
    await goal("bia");
    await invitePartner(db, "ana", { memberId: "bia", month: DEC }, DAY_2);
    expect(
      await invitePartner(db, "bia", { memberId: "ana", month: DEC }, DAY_2)
    ).toBe("paired");
    expect((await board("ana")).partner?.member.userId).toBe("bia");
    expect(await db.$count(goalPairs)).toBe(1);
  });

  it("never leaves someone with two partners", async () => {
    for (const id of ["ana", "bia", "caio"]) {
      await goal(id);
    }
    await invitePartner(db, "ana", { memberId: "bia", month: DEC }, DAY_2);
    await expect(
      invitePartner(db, "ana", { memberId: "caio", month: DEC }, DAY_2)
    ).rejects.toThrow("Cancele o convite");
    await invitePartner(db, "caio", { memberId: "bia", month: DEC }, DAY_2);
    const { invites } = await board("bia");
    expect(invites).toHaveLength(2);

    const answers = await Promise.allSettled(
      invites.map(({ id }) =>
        answerInvite(db, "bia", { inviteId: id, accept: true }, DAY_2)
      )
    );
    expect(answers.filter((item) => item.status === "fulfilled")).toHaveLength(
      1
    );
    const after = await board("bia");
    expect(after.partner).not.toBeNull();
    expect(after.invites).toEqual([]);
    await expect(
      invitePartner(db, "caio", { memberId: "bia", month: DEC }, DAY_2)
    ).rejects.toThrow(/já tem dupla/);
  });

  it("does not let someone insist after a no", async () => {
    await goal("ana");
    await goal("bia");
    await invitePartner(db, "ana", { memberId: "bia", month: DEC }, DAY_2);
    const [invite] = (await board("bia")).invites;
    await answerInvite(db, "bia", { inviteId: invite!.id, accept: false }, DAY_2);

    expect((await board("bia")).invites).toEqual([]);
    expect(await events("ana", DAY_2)).toEqual(["bia declined"]);
    expect(await events("bia", DAY_2)).toEqual([]);
    await expect(
      invitePartner(db, "ana", { memberId: "bia", month: DEC }, DAY_2)
    ).rejects.toThrow("Escolha outra");
    // Quem recusou pode mudar de ideia e chamar.
    await expect(
      invitePartner(db, "bia", { memberId: "ana", month: DEC }, DAY_2)
    ).resolves.toBe("invited");
  });

  it("cancels an invite without leaving a trace", async () => {
    await goal("ana");
    await invitePartner(db, "ana", { memberId: "bia", month: DEC }, DAY_2);
    const { sentInvite } = await board("ana");
    await cancelInvite(db, "bia", sentInvite!.id);
    expect((await board("bia")).invites).toHaveLength(1);
    await cancelInvite(db, "ana", sentInvite!.id);
    expect(await events("bia", DAY_2)).toEqual([]);
    expect(
      await invitePartner(db, "ana", { memberId: "bia", month: DEC }, DAY_2)
    ).toBe("invited");
  });

  it("records one note per week and shows it only to the pair", async () => {
    await pairUp("ana", "bia");
    await saveGoal(
      db,
      "ana",
      { month: DEC, body: "Meta de ana", visibility: "club" },
      DAY_2
    );
    await checkIn(db, "ana", "Mandei uma proposta", DAY_2);
    await checkIn(db, "ana", "Mandei duas propostas", day("2026-12-03"));
    await checkIn(db, "ana", "Uma resposta", day("2026-12-09"));

    expect((await board("bia")).partner?.goal?.checkIns).toEqual([
      { week: 2, note: "Uma resposta" },
      { week: 1, note: "Mandei duas propostas" },
    ]);
    expect(await events("bia", day("2026-12-09"))).toContain("ana checkedIn");

    const { items } = await clubGoals("caio");
    expect(items).toMatchObject([
      { body: "Meta de ana", weeks: [1, 2], isFree: false },
    ]);
    expect(JSON.stringify(items)).not.toContain("propostas");
    // A dupla ja aparece em cima, fora da lista do clube. O convite tambem.
    expect((await clubGoals("bia")).items).toEqual([]);
    await goal("chefe", "club");
    expect((await clubGoals("caio")).items).toHaveLength(2);
    await invitePartner(db, "chefe", { memberId: "caio", month: DEC }, DAY_2);
    expect((await clubGoals("caio")).items).toHaveLength(1);
  });

  it("lists club goals with free people first and hides the private ones", async () => {
    await goal("bia", "club", day("2026-12-01"));
    await goal("caio", "pair");
    await goal("chefe", "club");
    await closeGoal(
      db,
      "chefe",
      (await board("chefe")).mine!.id,
      "done",
      DAY_2
    );
    const { items } = await clubGoals("ana");
    expect(items.map((item) => [item.member.userId, item.isFree])).toEqual([
      ["bia", true],
      ["chefe", false],
    ]);
    await db.insert(suspensions).values({
      id: "s1",
      userId: "bia",
      suspendedByAdminId: "chefe",
      reason: "spam",
      createdAt: DAY_2,
    });
    expect((await clubGoals("ana")).items).toHaveLength(1);
  });

  it("closes the goal during the month or the next one", async () => {
    await pairUp("ana", "bia");
    const id = (await board("ana")).mine!.id;
    await expect(closeGoal(db, "bia", id, "done", DAY_2)).rejects.toThrow(
      "não encontrada"
    );
    await closeGoal(db, "ana", id, "partial", day("2027-01-03"));
    await expect(
      closeGoal(db, "ana", id, "done", day("2027-02-03"))
    ).rejects.toThrow("não encontrada");
    expect(await events("bia", day("2027-01-03"))).toContain("ana closed");
    await db.insert(goals).values({
      id: "antiga",
      userId: "ana",
      month: "2026-11",
      body: "Sem dupla",
      visibility: "pair",
      createdAt: DAY_2,
      updatedAt: DAY_2,
    });
    expect(await listPastGoals(db, "ana", day("2027-01-03"))).toMatchObject([
      { month: DEC, outcome: "partial", partnerName: "bia" },
      { month: "2026-11", outcome: null, partnerName: null },
    ]);
    await expect(checkIn(db, "ana", "Tarde demais", DAY_2)).rejects.toThrow(
      "já terminou"
    );
  });

  it("opens the month that still needs attention", async () => {
    expect(await pickGoalMonth(db, "ana", DAY_2)).toBe(DEC);
    const lastWeek = day("2026-12-26");
    expect(await pickGoalMonth(db, "ana", lastWeek)).toBe(JAN);
    await goal("ana");
    expect(await pickGoalMonth(db, "ana", lastWeek)).toBe(DEC);
    await closeGoal(db, "ana", (await board("ana")).mine!.id, "done", lastWeek);
    expect(await pickGoalMonth(db, "ana", lastWeek)).toBe(JAN);
  });

  it("lets anyone leave, and tells only the other side", async () => {
    await pairUp("ana", "bia");
    await leavePair(db, "bia", DEC, DAY_2);
    for (const id of ["ana", "bia"]) {
      expect((await board(id)).partner).toBeNull();
      expect((await board(id)).mine).not.toBeNull();
    }
    expect(await events("ana", DAY_2)).toEqual(["bia left"]);
    expect(await events("bia", DAY_2)).toEqual([]);
  });

  it("ends the pair when the goal is deleted or the person is blocked", async () => {
    await pairUp("ana", "bia");
    await expect(
      deleteOwnGoal(db, "bia", (await board("ana")).mine!.id)
    ).rejects.toThrow("não encontrada");
    await deleteOwnGoal(db, "ana", (await board("ana")).mine!.id);
    expect((await board("bia")).partner).toBeNull();

    await pairUp("bia", "caio");
    await setMemberBlocked(db, "caio", "bia", true, DAY_2);
    await endPairsBetween(db, "caio", "bia", DAY_2);
    expect((await board("bia")).partner).toBeNull();
    await expect(
      invitePartner(db, "caio", { memberId: "bia", month: DEC }, DAY_2)
    ).rejects.toThrow("Não dá para convidar");
  });

  it("reminds of the week on the fifth day and of the result after the month", async () => {
    await goal("ana");
    expect(await events("ana", day("2026-12-04"))).toEqual([]);
    expect(await events("ana", day("2026-12-05"))).toEqual(["week"]);
    await checkIn(db, "ana", "Andou", day("2026-12-05"));
    expect(await events("ana", day("2026-12-06"))).toEqual([]);
    expect(await events("ana", day("2026-12-12"))).toEqual(["week"]);
    expect(await events("ana", day("2027-01-02"))).toEqual(["closing"]);
    // Quem chega depois do lembrete da semana nao e cobrado por ela.
    await goal("bia", "pair", day("2026-12-13"));
    expect(await events("bia", day("2026-12-13"))).toEqual([]);
  });

  it("reports a goal with a copy of what the person could read", async () => {
    await pairUp("ana", "bia");
    await checkIn(db, "ana", "Texto ofensivo", DAY_2);
    const id = (await board("ana")).mine!.id;
    const report = (userId: string) =>
      createReport(db, userId, {
        targetType: "goal",
        targetId: id,
        reasonCategory: "harassment",
      });
    await expect(report("caio")).rejects.toThrow("Meta não encontrada");
    await expect(report("ana")).rejects.toThrow("Meta não encontrada");
    await leavePair(db, "bia", DEC, DAY_2);
    await report("bia");

    const admin = { userId: "chefe", role: "admin" as const };
    const [open] = await listOpenReports(db, admin);
    expect(open).toMatchObject({
      targetType: "goal",
      targetPreview: "Meta de ana\nTexto ofensivo",
      targetAuthorHandle: "ana",
      targetExists: true,
    });
    await resolveReport(db, admin, open!.id, {
      resolution: "resolved_removed",
    });
    expect((await board("ana")).mine).toBeNull();
  });

  it("exports the goals of the person and deletes them with the account", async () => {
    await pairUp("ana", "bia");
    await checkIn(db, "ana", "Registro da Ana", DAY_2);
    await checkIn(db, "bia", "Registro da Bia", DAY_2);
    const data = (await exportUserData(db, "ana"))!;
    expect(data.goals).toMatchObject([{ body: "Meta de ana" }]);
    expect(data.goalCheckIns).toMatchObject([{ note: "Registro da Ana" }]);
    expect(data.goalPairs).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain("Registro da Bia");

    await deleteUserAccountLgpd(db, new InMemoryMediaStorage(), "ana");
    const left = await board("bia");
    expect(left.partner).toBeNull();
    expect(left.mine).not.toBeNull();
    expect(await db.$count(goals)).toBe(1);
    expect(await db.$count(goalPairs)).toBe(0);
  });
});
