import type { Metadata } from "next";
import Link from "@/components/link";
import { redirect } from "next/navigation";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
    <div className="mx-auto w-full max-w-lg space-y-6 pt-4">
      <Card className="border-destructive/40 shadow-none">
        <CardHeader className="space-y-2">
          <div className="flex size-10 items-center justify-center rounded-lg border border-destructive/30 bg-destructive/5 text-destructive">
            <ShieldAlert className="size-5" aria-hidden="true" />
          </div>
          <CardTitle className="text-xl tracking-tight">
            Sua conta está suspensa
          </CardTitle>
          <CardDescription>
            O acesso à timeline, comentários, diretório e busca foi bloqueado
            temporariamente pela administração.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <ShieldAlert aria-hidden="true" />
            <AlertTitle>Motivo informado</AlertTitle>
            <AlertDescription>{session.suspensionReason}</AlertDescription>
          </Alert>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Mesmo durante uma suspensão, você mantém acesso completo aos seus
            direitos de privacidade (LGPD), incluindo exportação de dados em
            JSON e exclusão definitiva da conta.
          </p>

          <Button variant="outline" className="w-full" asChild>
            <Link href="/conta/privacidade">
              <ShieldCheck className="size-4" aria-hidden="true" />
              Acessar privacidade e dados
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
