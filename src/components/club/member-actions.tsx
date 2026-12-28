"use client";

import { Ban, Ellipsis, Flag, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { setMemberBlockedAction } from "@/app/(club)/mensagens/actions";
import { BlockDialog } from "@/components/club/block-dialog";
import { ReportInline } from "@/components/club/report-inline";
import { useToast } from "@/components/club/toast";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** O que da para fazer no perfil de outra pessoa. */
export function MemberActions({
  memberId,
  handle,
  name,
  blockedByMe,
}: {
  memberId: string;
  handle: string;
  name: string;
  blockedByMe: boolean;
}) {
  const router = useRouter();
  const showToast = useToast();
  const menuRef = useRef<HTMLButtonElement | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [isPending, startTransition] = useTransition();

  function setBlocked(blocked: boolean) {
    startTransition(async () => {
      try {
        const result = await setMemberBlockedAction({ memberId, blocked });
        if (!result.ok) {
          showToast(result.error ?? "Não deu certo. Tente de novo.", "tired");
          return;
        }
        showToast(blocked ? `Você bloqueou ${name}.` : "Desbloqueado.", "idle");
        router.refresh();
      } catch {
        showToast("Sem conexão. Tente de novo.", "tired");
      }
    });
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        {blockedByMe ? (
          <Button
            size="lg"
            variant="secondary"
            loading={isPending}
            onClick={() => setBlocked(false)}
          >
            Desbloquear
          </Button>
        ) : (
          <Button size="lg" asChild>
            <Link href={`/mensagens/${handle}`}>
              <Mail aria-hidden="true" />
              Mandar mensagem
            </Link>
          </Button>
        )}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            ref={menuRef}
            aria-label={`Opções do perfil de ${name}`}
            className="flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <Ellipsis className="size-5" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {blockedByMe ? null : (
              <DropdownMenuItem onSelect={() => setConfirmBlock(true)}>
                <Ban aria-hidden="true" />
                Bloquear
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setIsReporting(true)}>
              <Flag aria-hidden="true" />
              Denunciar perfil
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {isReporting ? (
        <ReportInline
          targetType="profile"
          targetId={memberId}
          onClose={() => setIsReporting(false)}
        />
      ) : null}
      <BlockDialog
        name={name}
        open={confirmBlock}
        onOpenChange={setConfirmBlock}
        onConfirm={() => setBlocked(true)}
        returnFocusRef={menuRef}
      />
    </div>
  );
}
