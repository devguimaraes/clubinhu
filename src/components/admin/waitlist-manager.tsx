"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Trash2 } from "lucide-react";
import {
  inviteFromWaitlistAction,
  removeFromWaitlistAction,
} from "@/app/(admin)/actions";
import { CopyInviteLink } from "@/components/admin/copy-invite-link";
import { ConfirmDialog } from "@/components/club/confirm-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatShortDate } from "@/lib/presentation";

export interface SerializedWaitlistEntry {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  invitedAt: string | null;
  invitationCode: string | null;
}

export function WaitlistManager({
  entries,
}: {
  entries: readonly SerializedWaitlistEntry[];
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  // A ordem de quando a pagina abriu: quem acabou de ser convidado nao pula
  // para o fim da lista enquanto o Admin ainda olha para ele.
  const [order] = useState(() => entries.map((entry) => entry.id));
  const [removing, setRemoving] = useState<SerializedWaitlistEntry | null>(
    null
  );
  const [notice, setNotice] = useState<{
    text: string;
    code: string | null;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function run(entryId: string, action: () => Promise<void>) {
    setPendingId(entryId);
    setNotice(null);
    setErrorMessage(null);
    try {
      await action();
      router.refresh();
    } catch {
      setErrorMessage("Sem conexão. Tente de novo.");
    } finally {
      setPendingId(null);
    }
  }

  const invite = (entry: SerializedWaitlistEntry) =>
    run(entry.id, async () => {
      const result = await inviteFromWaitlistAction({ entryId: entry.id });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível convidar.");
        return;
      }
      setNotice(
        result.data?.emailed
          ? { text: `Convite enviado para ${entry.email}.`, code: null }
          : {
              text: `O e-mail não saiu. Copie o link e mande para ${entry.name}.`,
              code: result.data?.code ?? null,
            }
      );
    });

  const remove = (entry: SerializedWaitlistEntry) =>
    run(entry.id, async () => {
      const result = await removeFromWaitlistAction({ entryId: entry.id });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível remover.");
      }
    });

  const position = new Map(order.map((id, index) => [id, index]));
  const sorted = [...entries].sort(
    (a, b) =>
      (position.get(a.id) ?? order.length) -
      (position.get(b.id) ?? order.length)
  );

  return (
    <div className="space-y-4">
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}
      <div role="status" className="empty:hidden">
        {notice ? (
          <Alert variant="muted">
            {notice.code ? (
              <AlertCircle aria-hidden="true" />
            ) : (
              <CheckCircle2 aria-hidden="true" />
            )}
            <AlertDescription className="flex w-full flex-wrap items-center justify-between gap-3">
              {notice.text}
              {notice.code ? (
                <CopyInviteLink code={notice.code} variant="default" />
              ) : null}
            </AlertDescription>
          </Alert>
        ) : null}
      </div>

      {entries.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">
          Ninguém na lista ainda.
        </p>
      ) : (
        <ul className="divide-y border-y">
          {sorted.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-bold">
                  <span className="truncate">{entry.name}</span>
                  {entry.invitedAt ? (
                    <Badge variant="secondary">
                      Convite em {formatShortDate(entry.invitedAt)}
                    </Badge>
                  ) : null}
                </p>
                <p className="text-sm wrap-anywhere text-muted-foreground">
                  {entry.email}, na lista desde{" "}
                  {formatShortDate(entry.createdAt)}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {entry.invitationCode ? (
                  <CopyInviteLink code={entry.invitationCode} />
                ) : null}
                <Button
                  type="button"
                  className="h-11"
                  variant={entry.invitedAt ? "ghost" : "secondary"}
                  loading={pendingId === entry.id}
                  disabled={pendingId !== null}
                  onClick={() => void invite(entry)}
                >
                  {entry.invitedAt ? "Convidar de novo" : "Convidar"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  aria-label={`Remover ${entry.name} da lista`}
                  disabled={pendingId !== null}
                  onClick={() => setRemoving(entry)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remover ${removing?.name ?? "a pessoa"} da lista?`}
        description={`O nome e o e-mail de ${removing?.name ?? "quem pediu"} são apagados da lista.`}
        confirmLabel="Remover"
        onConfirm={() => removing && void remove(removing)}
      />
    </div>
  );
}
