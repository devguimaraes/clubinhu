"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Delete, Share } from "lucide-react";
import { guessWordAction } from "@/app/palavrinha/actions";
import { Eyes } from "@/components/brand";
import Link from "@/components/link";
import { ShareButton } from "@/components/share/share-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WordGameState } from "@/lib/word-game";
import {
  foldWord,
  type LetterMark,
  MAX_GUESSES,
} from "@/modules/word-game/marks";
import { describeGuess, LetterTile, MARKS } from "./marks";

const KEY_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"] as const;
const LEGEND = ["hit", "near", "miss"] as const;
const LEGEND_LABELS: Record<LetterMark, string> = {
  hit: "Lugar certo",
  near: "Outro lugar",
  miss: "Não tem",
};
const RANK: Record<LetterMark, number> = { miss: 0, near: 1, hit: 2 };

const KEY_CLASSES =
  "flex h-[clamp(2.75rem,7.5dvh,3.25rem)] min-w-0 flex-1 items-center justify-center rounded-lg text-lg font-bold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring active:scale-95 motion-reduce:active:scale-100";

/** O melhor resultado de cada letra ate agora, para pintar o teclado. */
function marksByLetter(game: WordGameState["game"]): Map<string, LetterMark> {
  const best = new Map<string, LetterMark>();
  for (const { letters, marks } of game.guesses) {
    marks.forEach((mark, index) => {
      const letter = letters[index] ?? "";
      const known = best.get(letter);
      if (!known || RANK[mark] > RANK[known]) {
        best.set(letter, mark);
      }
    });
  }
  return best;
}

/**
 * Seis linhas e os vaos entre elas, da menor altura legivel a maior. As grades
 * de dentro esticam ate preencher, entao tudo cabe na tela sem rolar.
 */
const GRID_SPACE =
  "min-h-[calc(6*1.875rem+5*0.375rem)] max-h-[calc(6*3.5rem+5*0.375rem)] flex-1";

function attempts(total: number): string {
  return total === 1 ? "de primeira" : `em ${total} tentativas`;
}

export function WordGame({
  initial,
  isMember,
  joinHref,
  joinLabel,
  nextDate,
}: {
  initial: WordGameState;
  isMember: boolean;
  joinHref: string;
  joinLabel: string;
  /** Ja formatada, ou nula quando nao ha outra palavra marcada. */
  nextDate: string | null;
}) {
  const [{ game, streak }, setState] = useState(initial);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [newRow, setNewRow] = useState<number | null>(null);
  const resultRef = useRef<HTMLHeadingElement | null>(null);
  const isOver = game.status !== "playing";
  const known = marksByLetter(game);
  const columns = {
    gridTemplateColumns: `repeat(${game.length}, minmax(0, 3.5rem))`,
  };

  async function submit() {
    if (pending || isOver) {
      return;
    }
    if (draft.length < game.length) {
      setMessage(`A palavra tem ${game.length} letras.`);
      return;
    }
    setPending(true);
    setMessage(null);
    try {
      const result = await guessWordAction({
        roundId: game.roundId,
        guess: draft,
      });
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      const row = result.state.game.guesses.length - 1;
      const last = result.state.game.guesses[row];
      setState(result.state);
      setDraft("");
      setNewRow(row);
      if (last) {
        setSaid(describeGuess(last.letters, last.marks));
      }
    } catch {
      setMessage("Sem conexão. O palpite não contou.");
    } finally {
      setPending(false);
    }
  }

  function type(letter: string) {
    if (!pending) {
      setMessage(null);
      setDraft((current) =>
        current.length < game.length ? current + letter : current
      );
    }
  }

  function erase() {
    if (!pending) {
      setMessage(null);
      setDraft((current) => current.slice(0, -1));
    }
  }

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (isOver || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    // Com um botao ou link em foco, Enter e dele.
    const target = event.target instanceof Element ? event.target : null;
    if (event.key === "Enter" && !target?.closest("button, a")) {
      void submit();
    } else if (event.key === "Backspace") {
      erase();
    } else if (event.key.length === 1) {
      const letter = foldWord(event.key);
      if (/^[A-Z]$/.test(letter)) {
        type(letter);
      }
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  // O teclado some no fim, entao o foco vai para o resultado.
  const justEnded = isOver && newRow !== null;
  useEffect(() => {
    if (justEnded) {
      resultRef.current?.focus({ preventScroll: true });
      resultRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [justEnded]);

  return (
    <div
      className={cn("flex w-full flex-1 flex-col", isOver ? "gap-5" : "gap-3")}
    >
      <div className="space-y-2 text-center">
        <h1 className="text-[1.75rem] leading-none font-extrabold sm:text-5xl">
          Palavrinha
        </h1>
        {/* A legenda so faz sentido quando ja ha olhos na grade. */}
        {game.guesses.length === 0 ? (
          <p className="min-h-7 sm:text-lg">
            Palavra de social media, em até {MAX_GUESSES} tentativas.
          </p>
        ) : (
          <ul
            aria-label="O que os olhos dizem"
            className="flex min-h-7 flex-wrap justify-center gap-x-2 gap-y-1.5 text-[0.8125rem] font-semibold sm:gap-x-5 sm:text-sm"
          >
            {LEGEND.map((mark) => (
              <li key={mark} className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "flex h-6 w-7 items-center justify-center rounded-md sm:w-8",
                    MARKS[mark].className
                  )}
                >
                  <Eyes mood={MARKS[mark].mood} className="w-5 sm:w-5.5" />
                </span>
                {LEGEND_LABELS[mark]}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={cn("grid", !isOver && GRID_SPACE)}>
        <ol
          aria-label="Tentativas"
          className={cn(
            "grid gap-1.5",
            isOver ? "auto-rows-[3rem]" : "auto-rows-[minmax(0,1fr)]"
          )}
        >
          {Array.from({ length: MAX_GUESSES }, (_, row) => {
            const guess = game.guesses[row];
            const isCurrent = !isOver && row === game.guesses.length;
            if (!guess && isOver) {
              return null;
            }
            return (
              <li key={row} className="grid grid-rows-1">
                <span className="sr-only">
                  {guess
                    ? describeGuess(guess.letters, guess.marks)
                    : isCurrent
                      ? `Seu palpite: ${draft || "vazio"}`
                      : "Livre"}
                </span>
                <span
                  aria-hidden="true"
                  className="grid grid-rows-1 justify-center gap-1.5"
                  style={columns}
                >
                  {Array.from({ length: game.length }, (_, index) =>
                    guess ? (
                      <LetterTile
                        key={index}
                        index={index}
                        letter={guess.letters[index] ?? ""}
                        mark={guess.marks[index]}
                        isNew={row === newRow}
                      />
                    ) : (
                      <span
                        key={index}
                        className={cn("grid grid-rows-1", !isCurrent && "opacity-40")}
                      >
                        <LetterTile
                          letter={isCurrent ? (draft[index] ?? "") : ""}
                        />
                      </span>
                    )
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <p aria-live="polite" className="sr-only">
        {said}
      </p>

      {isOver && game.answer ? (
        <section className="flex flex-col items-center gap-4 text-center">
          <Eyes
            mood={game.status === "won" ? "love" : "tired"}
            className="w-20 text-brand-blue"
          />
          <h2
            ref={resultRef}
            tabIndex={-1}
            className="text-[1.75rem] leading-tight font-extrabold text-balance outline-none"
          >
            {game.status === "won"
              ? `Você acertou ${attempts(game.guesses.length)}`
              : "Não foi dessa vez"}
          </h2>
          <p className="max-w-md text-[1.0625rem] text-pretty">
            <strong className="block font-heading text-2xl font-extrabold">
              {game.answer.word}
            </strong>
            {game.answer.explanation}
          </p>
          <div className="flex w-full flex-col justify-center gap-2.5 sm:flex-row">
            <ShareButton
              subject={{
                kind: "word",
                number: game.number,
                won: game.status === "won",
                marks: game.guesses.map((guess) => guess.marks),
              }}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 font-semibold text-primary-foreground outline-none hover:bg-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <Share className="size-4" aria-hidden="true" />
              Compartilhar resultado
            </ShareButton>
            {isMember && game.answer.postId ? (
              <Button variant="outline" size="lg" asChild>
                <Link href={`/posts/${game.answer.postId}`}>
                  Conversar sobre a palavra
                </Link>
              </Button>
            ) : null}
          </div>
          <p className="text-muted-foreground">
            {streak !== null && streak > 1
              ? `Você jogou ${streak} palavras seguidas. `
              : ""}
            {nextDate ? `A próxima palavra sai em ${nextDate}.` : null}
          </p>
          {isMember ? null : (
            <div className="flex w-full flex-col items-center gap-4 rounded-3xl bg-brand-sky px-6 py-7 text-brand-ink">
              <p className="max-w-sm text-lg font-semibold text-balance">
                No Grupinho você guarda a sua sequência e conversa com quem
                também vive de social media.
              </p>
              <Button
                className="h-12 bg-brand-ink px-6 text-base text-white hover:bg-brand-ink/85"
                asChild
              >
                <Link href={joinHref}>{joinLabel}</Link>
              </Button>
            </div>
          )}
        </section>
      ) : (
        <div className="mx-auto mt-auto w-full max-w-lg space-y-2 sm:mt-0">
          <p
            role="status"
            className="flex min-h-6 items-center justify-center text-center font-semibold"
          >
            {message}
          </p>
          <div
            role="group"
            aria-label="Teclado"
            className="space-y-1.5"
            // O foco fica onde estava, para o Enter do teclado fisico valer.
            onMouseDown={(event) => event.preventDefault()}
          >
            {KEY_ROWS.map((letters, row) => (
              <div key={letters} className="flex gap-1 sm:gap-1.5">
                {row === 1 ? <span className="w-[4%]" /> : null}
                {row === 2 ? (
                  <button
                    type="button"
                    aria-label="Apagar letra"
                    onClick={erase}
                    className={cn(KEY_CLASSES, "flex-[1.5] bg-secondary")}
                  >
                    <Delete className="size-5" aria-hidden="true" />
                  </button>
                ) : null}
                {[...letters].map((letter) => {
                  const mark = known.get(letter);
                  return (
                    <button
                      key={letter}
                      type="button"
                      aria-label={
                        mark ? `${letter}, ${MARKS[mark].label}` : letter
                      }
                      onClick={() => type(letter)}
                      className={cn(
                        KEY_CLASSES,
                        !mark && "bg-secondary",
                        mark && mark !== "miss" && MARKS[mark].className,
                        mark === "miss" &&
                          "bg-transparent text-muted-foreground line-through"
                      )}
                    >
                      {letter}
                    </button>
                  );
                })}
                {row === 1 ? <span className="w-[4%]" /> : null}
                {row === 2 ? (
                  <button
                    type="button"
                    onClick={() => void submit()}
                    disabled={pending}
                    className={cn(
                      KEY_CLASSES,
                      "flex-[2] bg-primary text-[clamp(0.8125rem,4.1vw,1rem)] text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
                    )}
                  >
                    Tentar
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
