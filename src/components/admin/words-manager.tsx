"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { AlertCircle, CheckCircle2, Plus } from "lucide-react";
import {
  deleteRoundAction,
  scheduleWordsAction,
  updateRoundAction,
} from "@/app/(admin)/actions";
import { ConfirmDialog } from "@/components/club/confirm-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { parseWordList } from "@/modules/word-game/marks";

export interface AdminRound {
  id: string;
  number: number;
  word: string;
  explanation: string;
  postId: string | null;
  startsAt: string;
  when: string;
  players: number;
  status: "past" | "current" | "next";
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DAYS = 15;

/** Valor de `datetime-local` no fuso do aparelho. */
function toLocalInput(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

/** Depois da ultima palavra marcada ou, sem nenhuma, hoje as 8h. */
function suggestStart(rounds: readonly AdminRound[]): Date {
  const last = rounds.at(-1);
  if (last) {
    return new Date(new Date(last.startsAt).getTime() + DEFAULT_DAYS * DAY_MS);
  }
  const today = new Date();
  today.setHours(8, 0, 0, 0);
  return today;
}

function FormError({ children }: { children: string | null }) {
  return children ? (
    <Alert variant="destructive">
      <AlertCircle aria-hidden="true" />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  ) : null;
}

/** Envia o formulario e devolve o estado de espera e de erro. */
function useSubmit(onSaved: (text: string) => void) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(
    run: () => Promise<{ ok: boolean; error?: string }>,
    done: string
  ) {
    setError(null);
    setPending(true);
    try {
      const result = await run();
      if (result.ok) {
        onSaved(done);
      } else {
        setError(result.error ?? "Não deu certo. Tente de novo.");
      }
    } catch {
      setError("Sem conexão. Nada foi salvo.");
    } finally {
      setPending(false);
    }
  }

  return { pending, error, submit };
}

function ScheduleForm({
  rounds,
  onSaved,
}: {
  rounds: readonly AdminRound[];
  onSaved: (text: string) => void;
}) {
  const { pending, error, submit } = useSubmit(onSaved);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const words = parseWordList(String(data.get("words") ?? ""));
    void submit(
      () =>
        scheduleWordsAction({
          words,
          startsAt: new Date(String(data.get("startsAt"))).toISOString(),
          everyDays: Number(data.get("everyDays")),
        }),
      words.length === 1
        ? "1 palavra marcada."
        : `${words.length} palavras marcadas.`
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormError>{error}</FormError>
      <div className="space-y-2">
        <Label htmlFor="words-list">Palavras e explicações</Label>
        <Textarea
          id="words-list"
          name="words"
          rows={8}
          placeholder={"LIMÃO | Fruta azeda\nBANANA | Fruta doce"}
          aria-describedby="words-hint"
          required
        />
        <p id="words-hint" className="text-sm text-muted-foreground">
          Uma por linha, com uma barra antes da explicação. De 4 a 10 letras,
          sem espaço nem hífen.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="words-start">Primeira palavra em</Label>
          <Input
            id="words-start"
            name="startsAt"
            type="datetime-local"
            defaultValue={toLocalInput(suggestStart(rounds))}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="words-every">Dias entre uma e outra</Label>
          <Input
            id="words-every"
            name="everyDays"
            type="number"
            inputMode="numeric"
            min={1}
            max={90}
            defaultValue={DEFAULT_DAYS}
            required
          />
        </div>
      </div>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Marcar palavras
      </Button>
    </form>
  );
}

function EditForm({
  round,
  onSaved,
}: {
  round: AdminRound;
  onSaved: (text: string) => void;
}) {
  const { pending, error, submit } = useSubmit(onSaved);
  const hasStarted = round.status !== "next";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "");
    void submit(
      () =>
        updateRoundAction({
          roundId: round.id,
          word: text("word"),
          explanation: text("explanation"),
          postLink: text("postLink"),
        }),
      "Palavra salva."
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormError>{error}</FormError>
      <div className="space-y-2">
        <Label htmlFor="word-word">Palavra</Label>
        <Input
          id="word-word"
          name="word"
          defaultValue={round.word}
          readOnly={hasStarted}
          required
        />
        {hasStarted ? (
          <p className="text-sm text-muted-foreground">
            Já começou, então a palavra não muda mais.
          </p>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="word-explanation">Explicação</Label>
        <Textarea
          id="word-explanation"
          name="explanation"
          rows={4}
          maxLength={400}
          defaultValue={round.explanation}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="word-post">Link do post para conversar (opcional)</Label>
        <Input
          id="word-post"
          name="postLink"
          defaultValue={round.postId ? `/posts/${round.postId}` : ""}
          aria-describedby="word-post-hint"
        />
        <p id="word-post-hint" className="text-sm text-muted-foreground">
          Aparece para membros quando terminam. Cuidado para o post não entregar
          a palavra a quem ainda vai jogar.
        </p>
      </div>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Salvar
      </Button>
    </form>
  );
}

export function WordsManager({ rounds }: { rounds: readonly AdminRound[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<AdminRound | "new" | null>(null);
  const [toDelete, setToDelete] = useState<AdminRound | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const upcoming = rounds.filter((round) => round.status === "next").length;

  function handleSaved(text: string) {
    setEditing(null);
    setNotice({ ok: true, text });
    router.refresh();
  }

  async function handleDelete(round: AdminRound) {
    try {
      const result = await deleteRoundAction({ roundId: round.id });
      setNotice(
        result.ok
          ? { ok: true, text: "Palavra apagada." }
          : { ok: false, text: result.error ?? "A palavra não foi apagada." }
      );
      router.refresh();
    } catch {
      setNotice({ ok: false, text: "Sem conexão. Nada foi apagado." });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button className="h-11" onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" />
          Marcar palavras
        </Button>
        {rounds.length > 0 ? (
          <p className="text-sm text-muted-foreground">
            {upcoming === 0
              ? "Nenhuma palavra depois da atual."
              : upcoming === 1
                ? "Falta 1 palavra para estrear."
                : `Faltam ${upcoming} palavras para estrear.`}
          </p>
        ) : null}
      </div>

      <div role="status">
        {notice ? (
          <Alert variant={notice.ok ? "muted" : "destructive"}>
            {notice.ok ? (
              <CheckCircle2 aria-hidden="true" />
            ) : (
              <AlertCircle aria-hidden="true" />
            )}
            <AlertDescription>{notice.text}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      {rounds.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">
          Nenhuma palavra marcada. O jogo só aparece no site depois da primeira.
        </p>
      ) : (
        <ul className="divide-y rounded-2xl border">
          {rounds.map((round) => (
            <li
              key={round.id}
              className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center"
            >
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-bold">
                  {round.number}. {round.word}
                  {round.status === "current" ? <Badge>No ar</Badge> : null}
                </p>
                <p className="text-sm">{round.explanation}</p>
                <p className="text-sm text-muted-foreground">
                  {round.when}
                  {round.status === "next"
                    ? ""
                    : round.players === 1
                      ? ", 1 membro jogou"
                      : `, ${round.players} membros jogaram`}
                </p>
              </div>
              <div className="flex gap-2 max-sm:-ml-3">
                <Button
                  variant="ghost"
                  className="h-11"
                  onClick={() => setEditing(round)}
                >
                  Editar
                </Button>
                {round.status === "next" ? (
                  <Button
                    variant="ghost"
                    className="h-11 text-destructive"
                    onClick={() => setToDelete(round)}
                  >
                    Apagar
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={editing !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setEditing(null);
          }
        }}
      >
        {editing ? (
          <SheetContent
            title={editing === "new" ? "Marcar palavras" : "Editar palavra"}
            className="sm:max-w-xl"
          >
            {editing === "new" ? (
              <ScheduleForm rounds={rounds} onSaved={handleSaved} />
            ) : (
              <EditForm round={editing} onSaved={handleSaved} />
            )}
          </SheetContent>
        ) : null}
      </Sheet>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setToDelete(null);
          }
        }}
        description="A data dela fica sem palavra nova, e a anterior continua no ar."
        confirmLabel="Apagar palavra"
        onConfirm={() => {
          if (toDelete) {
            void handleDelete(toDelete);
          }
        }}
      />
    </div>
  );
}
