import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ConfirmEmail } from "@/components/auth/confirm-email";
import { EntryScreen } from "@/components/auth/entry-screen";
import { getOptionalServerSession, getRuntimeContext } from "@/lib/runtime";

export const metadata: Metadata = {
  title: "Confirme o seu e-mail",
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, runtime] = await Promise.all([
    searchParams,
    getRuntimeContext(),
  ]);
  const session = await getOptionalServerSession({ runtime });
  if (session) {
    redirect("/onboarding");
  }
  const linkExpired = Boolean(params.error);
  if (params.volta && !linkExpired) {
    // Confirmado, mas em outro navegador ou por um leitor de links do e-mail.
    redirect("/entrar?next=/onboarding&aviso=confirmado");
  }

  const { email } = await runtime.auth.api.getPendingSignUp({
    headers: await headers(),
  });

  return (
    <EntryScreen mood={linkExpired ? "doubtful" : "idle"}>
      <ConfirmEmail knownEmail={email} linkExpired={linkExpired} />
    </EntryScreen>
  );
}
