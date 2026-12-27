"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { AlertCircle, Ban, Ellipsis, RotateCcw, User } from "lucide-react";
import {
  revokeSuspensionAction,
  suspendUserAction,
} from "@/app/(admin)/actions";
import { useToast } from "@/components/club/toast";
import Link from "@/components/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { AdminMemberView } from "@/modules/moderation";

function SuspendForm({
  member,
  onDone,
}: {
  member: AdminMemberView;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsPending(true);
    try {
      const result = await suspendUserAction({
        targetUserId: member.id,
        reason: reason.trim(),
      });
      if (!result.ok) {
        setError(result.error ?? "Não foi possível suspender a conta.");
        return;
      }
      onDone();
    } catch {
      setError("Sem conexão. Nada mudou.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="suspend-reason">Motivo</Label>
        <Textarea
          id="suspend-reason"
          aria-describedby="suspend-reason-hint"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          minLength={5}
          maxLength={500}
          rows={3}
          required
        />
        <p id="suspend-reason-hint" className="text-sm text-muted-foreground">
          {member.name} lê este motivo e perde o acesso na hora.
        </p>
      </div>
      <Button
        type="submit"
        variant="destructive"
        size="lg"
        className="w-full"
        loading={isPending}
      >
        Suspender conta
      </Button>
    </form>
  );
}

export function MembersManager({
  members,
  currentAdminId,
}: {
  members: readonly AdminMemberView[];
  currentAdminId: string;
}) {
  const router = useRouter();
  const showToast = useToast();
  const [suspending, setSuspending] = useState<AdminMemberView | null>(null);

  async function reactivate(member: AdminMemberView) {
    try {
      const result = await revokeSuspensionAction({ targetUserId: member.id });
      if (!result.ok) {
        showToast(result.error ?? "Não foi possível reativar.", "tired");
        return;
      }
      showToast(`${member.name} pode entrar de novo.`, "happy");
      router.refresh();
    } catch {
      showToast("Sem conexão. Tente de novo.", "tired");
    }
  }

  return (
    <>
      <ul className="divide-y border-y">
        {members.map((member) => {
          const isSelf = member.id === currentAdminId;
          return (
            <li key={member.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-bold wrap-anywhere">{member.name}</span>
                  {member.handle ? (
                    <span className="text-sm wrap-anywhere text-muted-foreground">
                      @{member.handle}
                    </span>
                  ) : null}
                  {member.role === "admin" ? (
                    <Badge variant="secondary">Admin</Badge>
                  ) : null}
                  {member.emailVerified ? null : (
                    <Badge variant="secondary">E-mail não confirmado</Badge>
                  )}
                  {member.suspensionReason ? (
                    <Badge variant="destructive">Suspenso</Badge>
                  ) : null}
                </p>
                <p className="text-sm wrap-anywhere text-muted-foreground">
                  {member.email}
                </p>
                {member.suspensionReason ? (
                  <p className="text-sm wrap-anywhere">
                    Motivo: {member.suspensionReason}
                  </p>
                ) : null}
              </div>
              {member.handle || !isSelf ? (
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger
                    aria-label={`Opções de ${member.name}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
                  >
                    <Ellipsis className="size-5" aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    {member.handle ? (
                      <DropdownMenuItem asChild>
                        <Link href={`/membros/${member.handle}`}>
                          <User aria-hidden="true" />
                          Ver perfil
                        </Link>
                      </DropdownMenuItem>
                    ) : null}
                    {isSelf ? null : member.suspensionReason ? (
                      <DropdownMenuItem
                        onSelect={() => void reactivate(member)}
                      >
                        <RotateCcw aria-hidden="true" />
                        Reativar conta
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem onSelect={() => setSuspending(member)}>
                        <Ban aria-hidden="true" />
                        Suspender
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </li>
          );
        })}
      </ul>

      <Sheet
        open={suspending !== null}
        onOpenChange={(open) => !open && setSuspending(null)}
      >
        {suspending ? (
          <SheetContent title={`Suspender ${suspending.name}`}>
            <SuspendForm
              member={suspending}
              onDone={() => {
                setSuspending(null);
                showToast("Conta suspensa.", "idle");
                router.refresh();
              }}
            />
          </SheetContent>
        ) : null}
      </Sheet>
    </>
  );
}
