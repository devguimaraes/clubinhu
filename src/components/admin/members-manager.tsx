"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import {
  AlertCircle,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  revokeSuspensionAction,
  suspendUserAction,
} from "@/app/(admin)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { UserRole } from "@/db/constants";

export interface AdminMemberItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  handle: string | null;
  createdAt: string;
  activeSuspensionReason: string | null;
}

export interface MembersManagerProps {
  members: readonly AdminMemberItem[];
  currentAdminId: string;
}

export function MembersManager({
  members,
  currentAdminId,
}: MembersManagerProps) {
  const router = useRouter();
  const [openSuspendId, setOpenSuspendId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSuspend(
    event: FormEvent<HTMLFormElement>,
    targetUserId: string
  ) {
    event.preventDefault();
    setErrorMessage(null);
    setPendingUserId(targetUserId);

    try {
      const result = await suspendUserAction({
        targetUserId,
        reason: reason.trim(),
      });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível suspender a conta.");
        return;
      }
      setOpenSuspendId(null);
      setReason("");
      router.refresh();
    } finally {
      setPendingUserId(null);
    }
  }

  async function handleRevoke(targetUserId: string) {
    if (!window.confirm("Deseja revogar a suspensão e reativar esta conta?")) {
      return;
    }
    setErrorMessage(null);
    setPendingUserId(targetUserId);

    try {
      const result = await revokeSuspensionAction({ targetUserId });
      if (!result.ok) {
        setErrorMessage(
          result.error ?? "Não foi possível revogar a suspensão."
        );
        return;
      }
      router.refresh();
    } finally {
      setPendingUserId(null);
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

      {members.length === 0 ? (
        <div className="rounded-lg border border-dashed px-6 py-10 text-center">
          <p className="text-sm font-medium">Nenhum usuário cadastrado</p>
        </div>
      ) : (
        members.map((member) => {
          const isSuspended = member.activeSuspensionReason !== null;
          const isSelf = member.id === currentAdminId;
          const isPending = pendingUserId === member.id;
          const isFormOpen = openSuspendId === member.id;

          return (
            <Card key={member.id} className="shadow-none">
              <CardContent className="space-y-3 pt-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {member.name}
                      </span>
                      {member.handle ? (
                        <span className="font-mono text-xs text-muted-foreground">
                          @{member.handle}
                        </span>
                      ) : null}
                      {member.role === "admin" ? (
                        <Badge variant="default">Admin</Badge>
                      ) : (
                        <Badge variant="secondary">Membro</Badge>
                      )}
                      {isSuspended ? (
                        <Badge variant="destructive">Suspenso</Badge>
                      ) : null}
                    </div>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                      {member.email}
                    </p>
                    {isSuspended ? (
                      <p className="text-xs text-destructive">
                        Motivo: {member.activeSuspensionReason}
                      </p>
                    ) : null}
                  </div>

                  {!isSelf ? (
                    <div className="flex shrink-0 items-center gap-2">
                      {isSuspended ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleRevoke(member.id)}
                        >
                          {isPending ? (
                            <Loader2
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <ShieldCheck aria-hidden="true" />
                          )}
                          Revogar suspensão
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={isPending}
                          onClick={() => {
                            setOpenSuspendId(isFormOpen ? null : member.id);
                            setReason("");
                          }}
                        >
                          <ShieldAlert aria-hidden="true" />
                          Suspender
                        </Button>
                      )}
                    </div>
                  ) : null}
                </div>

                {isFormOpen ? (
                  <form
                    onSubmit={(event) => handleSuspend(event, member.id)}
                    className="space-y-3 rounded-lg border bg-muted/30 p-3"
                  >
                    <div className="space-y-1.5">
                      <Label
                        htmlFor={`suspend-reason-${member.id}`}
                        className="text-xs"
                      >
                        Motivo da suspensão
                      </Label>
                      <Input
                        id={`suspend-reason-${member.id}`}
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder="Descreva a violação das regras (mínimo 5 caracteres)."
                        minLength={5}
                        maxLength={500}
                        required
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setOpenSuspendId(null)}
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="submit"
                        variant="destructive"
                        size="sm"
                        disabled={isPending}
                      >
                        {isPending ? (
                          <Loader2
                            className="animate-spin"
                            aria-hidden="true"
                          />
                        ) : null}
                        Confirmar suspensão
                      </Button>
                    </div>
                  </form>
                ) : null}
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}
