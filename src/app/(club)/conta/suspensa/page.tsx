import type { Metadata } from "next";
import Link from "@/components/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SiteLinks } from "@/components/site-links";
import { requireUserOrRedirect } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Conta suspensa",
};

export default async function SuspendedAccountPage() {
  const session = await requireUserOrRedirect("/conta/suspensa");

  if (!session.suspensionReason) {
    redirect("/feed");
  }

  return (
    <div className="mx-auto w-full max-w-lg space-y-5 pt-4">
      <h1 className="text-2xl font-extrabold">Sua conta está suspensa</h1>
      <p>
        A equipe do Grupinho suspendeu o seu acesso aos posts, às mensagens e
        aos membros.
      </p>
      <div className="rounded-xl bg-muted px-4 py-3">
        <h2 className="font-bold">Motivo</h2>
        <p className="wrap-anywhere whitespace-pre-wrap">
          {session.suspensionReason}
        </p>
      </div>
      <p className="text-muted-foreground">
        Você continua podendo baixar os seus dados ou excluir a conta.
      </p>
      <Button variant="secondary" size="lg" asChild>
        <Link href="/conta/privacidade">Seus dados e conta</Link>
      </Button>
      <SiteLinks />
    </div>
  );
}
