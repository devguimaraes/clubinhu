"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import {
  AlertCircle,
  Ban,
  Check,
  Copy,
  Loader2,
  Plus,
} from "lucide-react";
import {
  createInvitationAction,
  revokeInvitationAction,
} from "@/app/(admin)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  revokedAt: string | null;
  createdAt: string;
  status: InvitationComputedStatus;
}

const STATUS_BADGE: Record<
  InvitationComputedStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  active: { label: "Ativo", variant: "default" },
  revoked: { label: "Revogado", variant: "destructive" },
  expired: { label: "Expirado", variant: "outline" },
  exhausted: { label: "Esgotado", variant: "secondary" },
};

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

export interface InvitationsManagerProps {
  invitations: readonly SerializedInvitationItem[];
  appOrigin: string;
}

export function InvitationsManager({
  invitations,
  appOrigin,
}: InvitationsManagerProps) {
  const router = useRouter();
  const [expiresInDays, setExpiresInDays] = useState("7");
  const [maxUses, setMaxUses] = useState("1");
  const [note, setNote] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsCreating(true);

    try {
      const result = await createInvitationAction({
        expiresInDays: Number(expiresInDays),
        maxUses: Number(maxUses),
        note: note.trim() || undefined,
      });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível criar o convite.");
        return;
      }
      setNote("");
      router.refresh();
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRevoke(invitationId: string) {
    if (!window.confirm("Deseja revogar este convite agora?")) {
      return;
    }
    setErrorMessage(null);
    setRevokingId(invitationId);

    try {
      const result = await revokeInvitationAction({ invitationId });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível revogar o convite.");
        return;
      }
      router.refresh();
    } finally {
      setRevokingId(null);
    }
  }

  async function handleCopy(item: SerializedInvitationItem) {
    const base =
      typeof window !== "undefined" ? window.location.origin : appOrigin;
    const url = `${base}/convite/${item.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setErrorMessage("Não foi possível copiar o link automaticamente.");
    }
  }

  return (
    <div className="space-y-6">
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Novo convite</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            {errorMessage ? (
              <Alert variant="destructive">
                <AlertCircle aria-hidden="true" />
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="invite-days">Expiração (dias)</Label>
                <Input
                  id="invite-days"
                  type="number"
                  min={1}
                  max={365}
                  value={expiresInDays}
                  onChange={(event) => setExpiresInDays(event.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="invite-max-uses">Limite de usos</Label>
                <Input
                  id="invite-max-uses"
                  type="number"
                  min={1}
                  max={1000}
                  value={maxUses}
                  onChange={(event) => setMaxUses(event.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="invite-note">Nota interna (opcional)</Label>
                <Input
                  id="invite-note"
                  type="text"
                  placeholder="Ex.: Turma beta maio"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  maxLength={500}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={isCreating}>
                {isCreating ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Plus aria-hidden="true" />
                )}
                Gerar convite
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {invitations.length === 0 ? (
        <div className="rounded-lg border border-dashed px-6 py-10 text-center">
          <p className="text-sm font-medium">Nenhum convite gerado ainda</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Use o formulário acima para criar seu primeiro link de entrada.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {invitations.map((item) => {
            const statusMeta = STATUS_BADGE[item.status];
            return (
              <Card key={item.id} className="shadow-none">
                <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-medium">
                        {item.code}
                      </span>
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Usos:{" "}
                      <span className="font-mono">
                        {item.usesCount}/{item.maxUses}
                      </span>{" "}
                      | Expira em {formatDate(item.expiresAt)}
                    </p>
                    {item.note ? (
                      <p className="text-xs text-muted-foreground">
                        Nota: {item.note}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(item)}
                    >
                      {copiedId === item.id ? (
                        <Check aria-hidden="true" />
                      ) : (
                        <Copy aria-hidden="true" />
                      )}
                      {copiedId === item.id ? "Link copiado" : "Copiar link"}
                    </Button>

                    {item.status === "active" ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={revokingId === item.id}
                        onClick={() => handleRevoke(item.id)}
                      >
                        {revokingId === item.id ? (
                          <Loader2 className="animate-spin" aria-hidden="true" />
                        ) : (
                          <Ban aria-hidden="true" />
                        )}
                        Revogar
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
