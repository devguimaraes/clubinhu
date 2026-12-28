"use client";

import { useActionState, useState } from "react";
import { AlertCircle } from "lucide-react";
import {
  joinWaitlistAction,
  type WaitlistFormState,
} from "@/app/(landing)/actions";
import { Eyes, MemberCard, TiltCard } from "@/components/brand";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LANDING_TITLE } from "./styles";

const INITIAL: WaitlistFormState = { status: "idle" };

/** Lista de espera: a carteirinha se escreve junto com o nome. */
export function WaitlistForm() {
  const [state, action, isPending] = useActionState(
    joinWaitlistAction,
    INITIAL
  );
  // Controlados: o React limpa o formulario depois da action, mesmo com erro.
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const isDone = state.status === "done";

  return (
    <>
      <div
        aria-hidden="true"
        className="flex w-full justify-center lg:flex-1"
      >
        <TiltCard className="max-w-64 -rotate-3 lg:max-w-88">
          <MemberCard
            name={name.trim() || undefined}
            color="tomato"
            mood={isDone ? "happy" : isPending ? "searching" : "idle"}
            alive
            stamped={isDone}
            stamping={isDone}
          />
        </TiltCard>
      </div>

      <div className="w-full space-y-5 lg:flex-1">
        <div className="space-y-3">
          <h2 className={LANDING_TITLE}>Peça o seu convite</h2>
          {isDone ? null : (
            <p className="text-lg">
              Entrar é gratuito. O convite chega no seu e-mail, por ordem de
              chegada.
            </p>
          )}
        </div>

        {isDone ? (
          <div
            role="status"
            className="flex items-center gap-4 rounded-3xl bg-card p-6 text-card-foreground"
          >
            <Eyes mood="happy" className="w-20 text-brand-blue" />
            <div className="min-w-0">
              <h3 className="text-2xl font-extrabold">Você está na lista</h3>
              <p>
                Quando for a sua vez, o convite chega em{" "}
                <strong className="wrap-anywhere">{email}</strong>.
              </p>
              {state.leaveHref ? (
                <Link
                  href={state.leaveHref}
                  className="inline-flex min-h-11 items-center rounded-sm text-sm font-semibold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                >
                  Sair da lista
                </Link>
              ) : null}
            </div>
          </div>
        ) : (
          <form
            action={action}
            className="space-y-4 rounded-3xl bg-card p-5 text-card-foreground sm:p-6"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="waitlist-name">Nome</Label>
                <Input
                  id="waitlist-name"
                  name="name"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  minLength={2}
                  maxLength={80}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="waitlist-email">E-mail</Label>
                <Input
                  id="waitlist-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={254}
                  required
                />
              </div>
            </div>

            <div aria-hidden="true" className="sr-only">
              <label htmlFor="waitlist-site">Não preencha</label>
              <input
                id="waitlist-site"
                name="site"
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                name="consent"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                required
                className="size-5 shrink-0 accent-primary"
              />
              Podem guardar meu nome e e-mail, só para enviar o convite. Posso
              sair da lista quando quiser.
            </label>

            {state.status === "error" ? (
              <p
                role="alert"
                className="flex items-center gap-2 text-sm font-semibold text-destructive"
              >
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                {state.error}
              </p>
            ) : null}

            <Button
              type="submit"
              className="h-13 w-full text-base"
              loading={isPending}
            >
              Pedir convite
            </Button>
          </form>
        )}
      </div>
    </>
  );
}
