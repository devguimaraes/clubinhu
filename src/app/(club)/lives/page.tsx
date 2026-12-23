import type { Metadata } from "next";
import Link from "next/link";
import { Radio } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireMemberOrRedirect } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lives",
};

export default async function LivesPage() {
  await requireMemberOrRedirect("/lives");

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Lives</h1>
          <Badge variant="secondary">Fase 2</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Transmissões ao vivo exclusivas para membros com chat em tempo real.
        </p>
      </div>

      <Card className="shadow-none">
        <CardHeader className="space-y-2">
          <div className="flex size-10 items-center justify-center rounded-lg border bg-muted/50">
            <Radio className="size-5 text-muted-foreground" aria-hidden="true" />
          </div>
          <CardTitle className="text-base">
            Lives e chat em tempo real chegam em breve
          </CardTitle>
          <CardDescription>
            Estamos preparando a agenda de transmissões ao vivo com replay e
            chat dedicado via Cloudflare Durable Objects. Assim que a primeira
            sessão for agendada pela administração, ela aparecerá aqui.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" asChild>
            <Link href="/feed">Voltar para a timeline</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
