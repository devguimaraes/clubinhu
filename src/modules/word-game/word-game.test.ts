import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { createDb, type Database } from "@/db";
import { wordPlays, wordRounds } from "@/db/schema";
import { dayKey } from "@/lib/relative-time";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import { createPost } from "@/modules/community";
import { deleteUserAccountLgpd, exportUserData } from "@/modules/compliance";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import { minutes, seedMember, seedTopic, T0 } from "@/test/seed";
import {
  addGuess,
  adoptGuesses,
  cleanGuesses,
  deleteRound,
  foldWord,
  getCurrentRound,
  getMemberGuesses,
  getNextFreeDay,
  getNextRoundStart,
  getRoundNumber,
  getWordStreak,
  guessAsMember,
  listRoundsForAdmin,
  markGuess,
  MAX_GUESSES,
  MISSES_FOR_MORE,
  parseWordList,
  scheduleWords,
  toWordGameView,
  updateRound,
  visibleHints,
  type WordRound,
} from "./index";

const DAY = 24 * 60;
/** Meia-noite em Brasilia, contando do dia do T0. */
const midnight = (day: number) =>
  new Date(Date.parse(`${dayKey(T0)}T03:00:00Z`) + day * DAY * 60_000);
const admin = { userId: "chefe", role: "admin" } as const;
const ana = { userId: "ana", role: "member" } as const;
const HINT = "Só para testar a regra.";

describe("word game rules", () => {
  it("marks each letter, with the exact place first", () => {
    expect(markGuess("BANANA", "BANANA")).toEqual(Array(6).fill("hit"));
    expect(markGuess("LIMAO", "MILHO")).toEqual([
      "near",
      "hit",
      "near",
      "miss",
      "hit",
    ]);
  });

  it("counts a repeated letter only as many times as the word has it", () => {
    expect(markGuess("TOMATE", "TTTTTT")).toEqual([
      "hit",
      "miss",
      "miss",
      "miss",
      "hit",
      "miss",
    ]);
    // O segundo A ja esta no lugar, entao so sobra um para o primeiro.
    expect(markGuess("SALSA", "AAAAS")).toEqual([
      "near",
      "hit",
      "miss",
      "miss",
      "near",
    ]);
  });

  it("treats accents, cedilla and case as the same letter", () => {
    expect(foldWord(" maçã ")).toBe("MACA");
    expect(markGuess("LIMÃO", "limao")).toEqual(Array(5).fill("hit"));
  });

  it("shows the first sentence, and the rest after some misses", () => {
    const hint = "Fruta azeda. Custa R$ 1.50 e vai no peixe! Só isso.";
    expect(visibleHints(hint, "LIMÃO", 0)).toEqual(["Fruta azeda."]);
    expect(visibleHints(hint, "LIMÃO", MISSES_FOR_MORE - 1)).toHaveLength(1);
    expect(visibleHints(hint, "LIMÃO", MISSES_FOR_MORE)).toEqual([
      "Fruta azeda.",
      "Custa R$ 1.50 e vai no peixe! Só isso.",
    ]);
    expect(visibleHints("Fruta azeda", "LIMÃO", 5)).toEqual(["Fruta azeda"]);
  });

  it("covers the word when the hint gives it away", () => {
    expect(visibleHints("O limao, ou limões, é azedo", "LIMÃO", 0)).toEqual([
      "O _____, ou limões, é azedo",
    ]);
    expect(visibleHints("Suco de LIMÃOZINHO", "LIMÃO", 0)).toEqual([
      "Suco de _____",
    ]);
  });

  it("reads one word per line and keeps the bar inside the hint", () => {
    expect(parseWordList("LIMÃO | Azedo\n\n  UVA|Doce | ou não \nPERA")).toEqual([
      { word: "LIMÃO", hint: "Azedo" },
      { word: "UVA", hint: "Doce | ou não" },
      { word: "PERA", hint: "" },
    ]);
  });
});

describe("word game rounds", () => {
  let ctx: TestD1Context;
  let db: Database;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    await seedMember(db, "chefe", { role: "admin" });
    await seedMember(db, "ana");
  });
  afterEach(() => ctx.close());

  const schedule = (words: string[], now = T0) =>
    scheduleWords(
      db,
      admin,
      { words: words.map((word) => ({ word, hint: HINT })) },
      now
    );
  const wordsByDay = async () =>
    (await listRoundsForAdmin(db, admin)).map(({ word, startsAt }) => [
      word,
      startsAt,
    ]);
  const roundAt = async (now: Date): Promise<WordRound> => {
    const round = await getCurrentRound(db, now);
    if (!round) {
      throw new Error("No round");
    }
    return round;
  };

  it("runs one word a day, from midnight to midnight", async () => {
    expect(await getCurrentRound(db, T0)).toBeNull();
    expect(await getNextFreeDay(db, T0)).toEqual(midnight(0));
    await schedule(["limão", "banana"]);

    const first = await roundAt(new Date(midnight(1).getTime() - 1));
    expect(first.word).toBe("LIMÃO");
    expect(await getRoundNumber(db, first)).toBe(1);
    expect(await getNextRoundStart(db, T0)).toEqual(midnight(1));

    const second = await roundAt(midnight(1));
    expect(second.word).toBe("BANANA");
    expect(await getRoundNumber(db, second)).toBe(2);
    expect(await getNextRoundStart(db, midnight(1))).toBeNull();
  });

  it("adds new words after the last one, or today when the line is over", async () => {
    await schedule(["limão", "banana"]);
    await schedule(["manga"]);
    expect(await getNextFreeDay(db, T0)).toEqual(midnight(3));
    await schedule(["melao"], minutes(9 * DAY));
    expect(await wordsByDay()).toEqual([
      ["LIMÃO", midnight(0)],
      ["BANANA", midnight(1)],
      ["MANGA", midnight(2)],
      ["MELAO", midnight(9)],
    ]);
  });

  it("moves the next words up when one is deleted", async () => {
    // Fora de ordem no banco, para a troca de datas nao depender dela.
    await db.insert(wordRounds).values(
      [3, 1, 2, 0].map((day) => ({
        id: `dia-${day}`,
        word: `PALAVRA${"ABCD"[day]}`,
        hint: HINT,
        startsAt: midnight(day),
        createdAt: T0,
      }))
    );
    await deleteRound(db, admin, "dia-1", T0);
    expect(await wordsByDay()).toEqual([
      ["PALAVRAA", midnight(0)],
      ["PALAVRAC", midnight(1)],
      ["PALAVRAD", midnight(2)],
    ]);
  });

  it("packs an old schedule into one word a day", async () => {
    const now = Date.now();
    const tomorrow = Date.parse(
      `${dayKey(new Date(now + DAY * 60_000))}T03:00:00Z`
    );
    const started = new Date(now - 60 * 60_000);
    await db.insert(wordRounds).values(
      [5, 1, 3].map((day) => ({
        id: `dia-${day}`,
        word: `PALAVRA${day}`,
        hint: HINT,
        startsAt: new Date(now + day * DAY * 60_000),
        createdAt: T0,
      }))
    );
    await db.insert(wordRounds).values({
      id: "no-ar",
      word: "LIMÃO",
      hint: HINT,
      startsAt: started,
      createdAt: T0,
    });
    const steps = readFileSync("drizzle/0012_daily_words.sql", "utf8").split(
      "--> statement-breakpoint"
    );
    for (const step of steps) {
      await ctx.d1.prepare(step).run();
    }
    expect(await wordsByDay()).toEqual([
      ["LIMÃO", started],
      ["PALAVRA1", new Date(tomorrow)],
      ["PALAVRA3", new Date(tomorrow + DAY * 60_000)],
      ["PALAVRA5", new Date(tomorrow + 2 * DAY * 60_000)],
    ]);
  });

  it("only gives the answer away when the round is over", async () => {
    await schedule(["limão"]);
    const round = await roundAt(T0);

    const playing = toWordGameView(round, 1, ["MILHO"]);
    expect(playing.status).toBe("playing");
    expect(playing.answer).toBeNull();
    expect(playing.hints).toEqual([HINT]);
    expect(JSON.stringify(playing)).not.toContain("LIM");

    const won = toWordGameView(round, 1, ["MILHO", "LIMAO"]);
    expect(won.status).toBe("won");
    expect(won.answer).toMatchObject({ word: "LIMÃO", hint: HINT });
    expect(won.hints).toEqual([]);

    const wrong = ["AAAAA", "BBBBB", "CCCCC", "DDDDD", "EEEEE", "FFFFF"];
    expect(wrong).toHaveLength(MAX_GUESSES);
    expect(toWordGameView(round, 1, wrong).status).toBe("lost");
  });

  it("does not spend a guess on an invalid or repeated word", async () => {
    await schedule(["limão"]);
    const round = await roundAt(T0);
    expect(() => addGuess(round, [], "uva")).toThrow("5 letras");
    expect(() => addGuess(round, [], "l1mao")).toThrow("5 letras");
    expect(() => addGuess(round, ["MILHO"], "milho")).toThrow("já tentou");
    expect(() => addGuess(round, ["LIMAO"], "MILHO")).toThrow("já terminou");
  });

  it("keeps only the valid start of guesses that came from outside", async () => {
    await schedule(["limão"]);
    const round = await roundAt(T0);
    expect(cleanGuesses(round, ["MILHO", "<b>", "LIMAO"])).toEqual(["MILHO"]);
    expect(cleanGuesses(round, ["LIMAO", "MILHO"])).toEqual(["LIMAO"]);
  });

  it("saves the guesses of a member and closes the round", async () => {
    await schedule(["limão"]);
    const round = await roundAt(T0);
    await guessAsMember(db, round, "ana", "milho", minutes(1));
    expect(await getMemberGuesses(db, round.id, "ana")).toEqual(["MILHO"]);
    expect(await guessAsMember(db, round, "ana", "limão", minutes(2))).toEqual([
      "MILHO",
      "LIMAO",
    ]);
    await expect(
      guessAsMember(db, round, "ana", "bingo", minutes(3))
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const [play] = await db.select().from(wordPlays);
    expect(play?.finishedAt).toEqual(minutes(2));
  });

  it("does not lose a guess when two arrive together", async () => {
    await schedule(["limão"]);
    const round = await roundAt(T0);
    const results = await Promise.allSettled([
      guessAsMember(db, round, "ana", "milho", T0),
      guessAsMember(db, round, "ana", "bingo", T0),
    ]);
    const saved = await getMemberGuesses(db, round.id, "ana");
    expect(saved).toHaveLength(
      results.filter((result) => result.status === "fulfilled").length
    );
  });

  it("keeps what someone played before creating the account", async () => {
    await schedule(["limão"]);
    const round = await roundAt(T0);
    await adoptGuesses(db, round, "ana", [], T0);
    expect(await getMemberGuesses(db, round.id, "ana")).toEqual([]);

    await adoptGuesses(db, round, "ana", ["MILHO", "LIMAO"], T0);
    expect(await getMemberGuesses(db, round.id, "ana")).toEqual([
      "MILHO",
      "LIMAO",
    ]);
    expect(await getWordStreak(db, "ana", T0)).toBe(1);

    await adoptGuesses(db, round, "ana", ["LIMBO"], T0);
    expect(await getMemberGuesses(db, round.id, "ana")).toHaveLength(2);
  });

  it("counts the rounds in a row, and the open one does not break it", async () => {
    await schedule(["limão", "manga", "melao", "pitanga"]);
    const play = async (day: number, guess: string) =>
      guessAsMember(
        db,
        await roundAt(minutes(day * DAY)),
        "ana",
        guess,
        minutes(day * DAY)
      );
    expect(await getWordStreak(db, "ana", T0)).toBe(0);
    await play(0, "limão");
    await play(1, "manga");
    expect(await getWordStreak(db, "ana", minutes(DAY))).toBe(2);
    expect(await getWordStreak(db, "ana", minutes(2 * DAY))).toBe(2);
    expect(await getWordStreak(db, "ana", minutes(3 * DAY))).toBe(0);
    await play(3, "pitanga");
    expect(await getWordStreak(db, "ana", minutes(3 * DAY))).toBe(1);
  });

  it("rejects bad lists and says which line is wrong", async () => {
    await expect(schedule(["limão", "duas palavras"])).rejects.toThrow(
      "Linha 2 (duas palavras)"
    );
    await expect(schedule(["limão", "LIMAO"])).rejects.toThrow("já está");
    await expect(schedule(["uva"])).rejects.toThrow("de 4 a 10 letras");
    expect(await db.select().from(wordRounds)).toHaveLength(0);

    await schedule(["limão"]);
    await expect(schedule(["limao"])).rejects.toThrow("já está");
  });

  it("takes a full list in one go", async () => {
    const letters = "ABCDEFGHIJ";
    const words = Array.from(
      { length: 100 },
      (_, index) =>
        `PERA${letters[Math.floor(index / 10)]}${letters[index % 10]}`
    );
    expect(await schedule(words)).toBe(100);
    expect(await listRoundsForAdmin(db, admin)).toHaveLength(100);
  });

  it("lets only an admin read or change the words", async () => {
    await schedule(["limão"]);
    const { id } = await roundAt(T0);
    const forbidden = { code: "FORBIDDEN" };
    await expect(listRoundsForAdmin(db, ana)).rejects.toMatchObject(forbidden);
    await expect(deleteRound(db, ana, id)).rejects.toMatchObject(forbidden);
    await expect(
      updateRound(db, ana, {
        roundId: id,
        word: "banana",
        hint: HINT,
      })
    ).rejects.toMatchObject(forbidden);
    await expect(
      scheduleWords(db, ana, { words: [] })
    ).rejects.toMatchObject(forbidden);
  });

  it("locks the word after the start, but not the text or the post", async () => {
    await schedule(["limão", "banana"]);
    const [first, second] = await listRoundsForAdmin(db, admin);
    if (!first || !second) {
      throw new Error("Missing rounds");
    }
    const post = await createPost(db, "ana", {
      topicId: await seedTopic(db),
      body: "Bora falar disso?",
    });
    const edit = (roundId: string, word: string, postLink = "") =>
      updateRound(
        db,
        admin,
        { roundId, word, hint: "Um texto novo aqui.", postLink },
        T0
      );

    await expect(edit(first.id, "manga")).rejects.toThrow("já entrou no ar");
    await edit(first.id, "limão", `https://site.test/posts/${post.id}?x=1`);
    expect((await roundAt(T0)).postId).toBe(post.id);
    await expect(edit(first.id, "limão", "https://site.test")).rejects.toThrow(
      "link de um post"
    );
    await expect(edit(second.id, "LIMAO")).rejects.toThrow("já está");
    await edit(second.id, "manga");

    await expect(deleteRound(db, admin, first.id, T0)).rejects.toThrow(
      "ainda não entrou no ar"
    );
    await deleteRound(db, admin, second.id, T0);
    expect(await getNextRoundStart(db, T0)).toBeNull();
  });

  it("exports the plays and deletes them with the account", async () => {
    await schedule(["limão"]);
    await guessAsMember(db, await roundAt(T0), "ana", "milho", T0);
    expect((await exportUserData(db, "ana"))?.wordPlays).toHaveLength(1);
    await deleteUserAccountLgpd(db, new InMemoryMediaStorage(), "ana");
    expect(
      await db.select().from(wordPlays).where(eq(wordPlays.userId, "ana"))
    ).toHaveLength(0);
  });
});
