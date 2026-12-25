"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Copy, MailPlus, Trash2 } from "lucide-react";
import {
  inviteFromWaitlistAction,
  removeFromWaitlistAction,
} from "@/app/(admin)/actions";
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
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<SerializedWaitlistEntry | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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
          ? `Convite enviado para ${entry.email}.`
          : `Convite criado, mas o e-mail não saiu. Copie o link e mande para ${entry.name}.`
      );
    });

  const remove = (entry: SerializedWaitlistEntry) =>
    run(entry.id, async () => {
      const result = await removeFromWaitlistAction({ entryId: entry.id });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível remover.");
      }
    });

  async function copy(entry: SerializedWaitlistEntry) {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/convite/${entry.invitationCode}`
      );
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setErrorMessage("Não foi possível copiar o link automaticamente.");
    }
  }

  return (
    <div className="space-y-4">
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}
      <p role="status" className="text-sm font-semibold empty:hidden">
        {notice}
      </p>

      {entries.length === 0 ? (
        <div className="rounded-lg border border-dashed px-6 py-10 text-center">
          <p className="text-sm font-medium">Ninguém na lista ainda</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Quem se inscrever no site aparece aqui.
          </p>
        </div>
      ) : (
        <ul className="divide-y border-y">
          {entries.map((entry) => (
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
                  {entry.email} · na lista desde{" "}
                  {formatShortDate(entry.createdAt)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {entry.invitationCode ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void copy(entry)}
                  >
                    {copiedId === entry.id ? (
                      <Check aria-hidden="true" />
                    ) : (
                      <Copy aria-hidden="true" />
                    )}
                    {copiedId === entry.id ? "Copiado" : "Copiar link"}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant={entry.invitedAt ? "outline" : "default"}
                  loading={pendingId === entry.id}
                  disabled={pendingId !== null}
                  onClick={() => void invite(entry)}
                >
                  <MailPlus aria-hidden="true" />
                  {entry.invitedAt ? "Convidar de novo" : "Convidar"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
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
        description={`O nome e o e-mail de ${removing?.name ?? "quem pediu"} são apagados da lista.`}
        confirmLabel="Remover"
        onConfirm={() => removing && void remove(removing)}
      />
    </div>
  );
}
