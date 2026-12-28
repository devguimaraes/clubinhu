import type { Metadata } from "next";
import Link from "@/components/link";
import { EntryHeading, EntryScreen } from "@/components/auth/entry-screen";
import { NewPasswordForm } from "@/components/auth/new-password-form";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Senha nova",
  // O endereco leva o token de uso unico.
  referrer: "no-referrer",
  robots: { index: false },
};

export default async function NewPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await searchParams;
  if (typeof token === "string" && token.length > 0) {
    return <NewPasswordForm token={token} />;
  }
  return (
    <EntryScreen mood="doubtful">
      <EntryHeading
        title="Este link venceu"
        text="Ele vale por 1 hora e só funciona uma vez. Peça outro para criar a senha."
      />
      <Button size="lg" asChild>
        <Link href="/esqueci-senha">Pedir outro link</Link>
      </Button>
    </EntryScreen>
  );
}
