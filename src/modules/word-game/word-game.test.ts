import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createDb, type Database } from "@/db";
import { wordPlays, wordRounds } from "@/db/schema";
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
  getNextRoundStart,
  getRoundNumber,
  getWordStreak,
  guessAsMember,
  listRoundsForAdmin,
  markGuess,
  MAX_GUESSES,
  parseWordList,
  scheduleWords,
  type ScheduleWordsInput,
  toWordGameView,
  updateRound,
  type WordRound,
} from "./index";

const DAY = 24 * 60;
const admin = { userId: "chefe", role: "admin" } as const;
const ana = { userId: "ana", role: "member" } as const;
const EXPLANATION = "Só para testar a regra.";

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

  it("reads one word per line and keeps the bar inside the explanation", () => {
    expect(parseWordList("LIMÃO | Azedo\n\n  UVA|Doce | ou não \nPERA")).toEqual([
      { word: "LIMÃO", explanation: "Azedo" },
      { word: "UVA", explanation: "Doce | ou não" },
      { word: "PERA", explanation: "" },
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

  const schedule = (words: string[], input: Partial<ScheduleWordsInput> = {}) =>
    scheduleWords(
      db,
      admin,
      {
        words: words.map((word) => ({ word, explanation: EXPLANATION })),
        startsAt: T0,
        everyDays: 15,
        ...input,
      },
      T0
    );
  const roundAt = async (now: Date): Promise<WordRound> => {
    const round = await getCurrentRound(db, now);
    if (!round) {
      throw new Error("No round");
    }
    return round;
  };

  it("runs one word at a time, in order", async () => {
    expect(await getCurrentRound(db, T0)).toBeNull();
    await schedule(["limão", "banana"]);

    const first = await roundAt(minutes(14 * DAY));
    expect(first.word).toBe("LIMÃO");
    expect(await getRoundNumber(db, first)).toBe(1);
    expect(await getNextRoundStart(db, T0)).toEqual(minutes(15 * DAY));

    const second = await roundAt(minutes(15 * DAY));
    expect(second.word).toBe("BANANA");
    expect(await getRoundNumber(db, second)).toBe(2);
    expect(await getNextRoundStart(db, minutes(15 * DAY))).toBeNull();
  });

  it("only gives the answer away when the round is over", async () => {
    await schedule(["limão"]);
    const round = await roundAt(T0);

    const playing = toWordGameView(round, 1, ["MILHO"]);
    expect(playing.status).toBe("playing");
    expect(playing.answer).toBeNull();
    expect(JSON.stringify(playing)).not.toContain("LIM");

    const won = toWordGameView(round, 1, ["MILHO", "LIMAO"]);
    expect(won.status).toBe("won");
    expect(won.answer?.word).toBe("LIMÃO");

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
    await schedule(["limão", "manga", "melao", "pitanga"], { everyDays: 1 });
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
    await expect(schedule(["banana"])).rejects.toThrow("depois da última");
    await expect(
      schedule(["limao"], { startsAt: minutes(DAY) })
    ).rejects.toThrow("já está");
  });

  it("takes a full list in one go", async () => {
    const letters = "ABCDEFGHIJ";
    const words = Array.from(
      { length: 100 },
      (_, index) =>
        `PERA${letters[Math.floor(index / 10)]}${letters[index % 10]}`
    );
    expect(await schedule(words, { everyDays: 1 })).toBe(100);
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
        explanation: EXPLANATION,
      })
    ).rejects.toMatchObject(forbidden);
    await expect(
      scheduleWords(db, ana, { words: [], startsAt: T0, everyDays: 1 })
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
        { roundId, word, explanation: "Um texto novo aqui.", postLink },
        T0
      );

    await expect(edit(first.id, "manga")).rejects.toThrow("já começou");
    await edit(first.id, "limão", `https://site.test/posts/${post.id}?x=1`);
    expect((await roundAt(T0)).postId).toBe(post.id);
    await expect(edit(first.id, "limão", "https://site.test")).rejects.toThrow(
      "link de um post"
    );
    await expect(edit(second.id, "LIMAO")).rejects.toThrow("já está");
    await edit(second.id, "manga");

    await expect(deleteRound(db, admin, first.id, T0)).rejects.toThrow(
      "ainda não começou"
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
