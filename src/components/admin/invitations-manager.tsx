"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import {
  createInvitationAction,
  revokeInvitationAction,
} from "@/app/(admin)/actions";
import { CopyInviteLink } from "@/components/admin/copy-invite-link";
import { ConfirmDialog } from "@/components/club/confirm-dialog";
import { useToast } from "@/components/club/toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { InvitationComputedStatus } from "@/modules/identity";

export interface SerializedInvitationItem {
  id: string;
  code: string;
  note: string | null;
  maxUses: number;
  usesCount: number;
  expiresAt: string;
  status: InvitationComputedStatus;
}

/** Convite que ainda vale nao leva etiqueta. */
const STATUS_LABELS: Record<
  Exclude<InvitationComputedStatus, "active">,
  string
> = {
  revoked: "Revogado",
  expired: "Vencido",
  exhausted: "Usado",
};

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

export function InvitationsManager({
  invitations,
}: {
  invitations: readonly SerializedInvitationItem[];
}) {
  const router = useRouter();
  const showToast = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<SerializedInvitationItem | null>(
    null
  );
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setErrorMessage(null);
    setCreatedCode(null);
    setIsCreating(true);

    try {
      const result = await createInvitationAction({
        expiresInDays: Number(data.get("days")),
        maxUses: Number(data.get("maxUses")),
        note: String(data.get("note") ?? "").trim() || undefined,
      });
      if (!result.ok || !result.data) {
        setErrorMessage(result.error ?? "Não foi possível criar o convite.");
        return;
      }
      form.reset();
      setCreatedCode(result.data.code);
      router.refresh();
    } catch {
      setErrorMessage("Sem conexão. Tente de novo.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRevoke(item: SerializedInvitationItem) {
    setPendingId(item.id);
    try {
      const result = await revokeInvitationAction({ invitationId: item.id });
      if (!result.ok) {
        showToast(result.error ?? "Não foi possível revogar.", "tired");
        return;
      }
      showToast("Convite revogado.", "idle");
      setCreatedCode((code) => (code === item.code ? null : code));
      router.refresh();
    } catch {
      showToast("Sem conexão. Tente de novo.", "tired");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={handleCreate} className="space-y-4">
        {errorMessage ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="invite-max-uses">Quantas pessoas</Label>
            <Input
              id="invite-max-uses"
              name="maxUses"
              type="number"
              inputMode="numeric"
              min={1}
              max={1000}
              defaultValue={1}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite-days">Dias de validade</Label>
            <Input
              id="invite-days"
              name="days"
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              defaultValue={7}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite-note">Nota (só a equipe vê)</Label>
            <Input
              id="invite-note"
              name="note"
              autoComplete="off"
              maxLength={500}
            />
          </div>
        </div>
        <Button type="submit" className="h-11" loading={isCreating}>
          Criar convite
        </Button>
        <div role="status">
          {createdCode ? (
            <Alert variant="muted">
              <CheckCircle2 aria-hidden="true" />
              <AlertDescription className="flex w-full flex-wrap items-center justify-between gap-3">
                Convite criado.
                <CopyInviteLink code={createdCode} />
              </AlertDescription>
            </Alert>
          ) : null}
        </div>
      </form>

      {invitations.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">
          Nenhum convite ainda.
        </p>
      ) : (
        <ul className="divide-y border-y">
          {invitations.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm wrap-anywhere">
                    {item.code}
                  </span>
                  {item.status === "active" ? null : (
                    <Badge variant="secondary">
                      {STATUS_LABELS[item.status]}
                    </Badge>
                  )}
                </p>
                <p className="text-sm text-muted-foreground">
                  {item.usesCount} de {item.maxUses}{" "}
                  {item.maxUses === 1 ? "uso" : "usos"}, vale até{" "}
                  {formatDate(item.expiresAt)}
                </p>
                {item.note ? (
                  <p className="text-sm wrap-anywhere text-muted-foreground">
                    {item.note}
                  </p>
                ) : null}
              </div>
              {item.status === "active" ? (
                <div className="flex shrink-0 items-center gap-2">
                  <CopyInviteLink code={item.code} />
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11"
                    loading={pendingId === item.id}
                    onClick={() => setRevoking(item)}
                  >
                    Revogar
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(open) => !open && setRevoking(null)}
        title="Revogar o convite?"
        description="O link para de funcionar na hora. Quem já entrou por ele continua no Grupinho."
        confirmLabel="Revogar"
        onConfirm={() => revoking && void handleRevoke(revoking)}
      />
    </div>
  );
}
