import type { Metadata } from "next";
import Link from "@/components/link";
import { EntryHeading, EntryScreen } from "@/components/auth/entry-screen";
import { ResendVerification } from "@/components/auth/resend-verification";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Confirme seu e-mail",
};

export default function VerifyEmailPage() {
  return (
    <EntryScreen>
      <EntryHeading
        title="Foi um e-mail pra você"
        text="Abre e clica no botão. Se não achou, olha no spam, que o Pauta às vezes erra a janela."
        step={1}
        back={{ href: "/cadastro" }}
      />
      <Button size="lg" asChild>
        <Link href="/entrar?next=/onboarding">Já confirmei</Link>
      </Button>
      <ResendVerification />
    </EntryScreen>
  );
}
