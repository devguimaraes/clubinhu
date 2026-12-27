"use client";

import { useActionState } from "react";
import {
  leaveWaitlistAction,
  type WaitlistFormState,
} from "@/app/(landing)/actions";
import { Eyes } from "@/components/brand";
import { Button } from "@/components/ui/button";

const INITIAL: WaitlistFormState = { status: "idle" };

export function LeaveForm({ id }: { id: string }) {
  const [state, action, isPending] = useActionState(
    leaveWaitlistAction,
    INITIAL
  );

  if (state.status === "done") {
    return (
      <div role="status" className="space-y-4">
        <Eyes mood="asleep" className="mx-auto w-28 text-brand-blue" />
        <h1 className="text-3xl font-extrabold">Pedido apagado</h1>
        <p className="text-muted-foreground">
          Apagamos o nome e o e-mail deste pedido. Se você já tinha pedido
          convite antes, saia também pelo link daquele pedido.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <Eyes mood="doubtful" className="mx-auto w-28 text-brand-blue" />
      <h1 className="text-3xl font-extrabold">Sair da lista?</h1>
      <p className="text-muted-foreground">
        Apagamos o seu nome e o seu e-mail. Convite que já chegou continua
        valendo.
      </p>
      <input type="hidden" name="id" value={id} />
      {state.status === "error" ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" className="h-12 w-full" loading={isPending}>
        Sair e apagar meus dados
      </Button>
    </form>
  );
}
