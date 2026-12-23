import Link from "next/link";
import {
  ArrowRight,
  Lock,
  MessageSquare,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { getRuntimeAccessMode } from "@/lib/runtime";

export const dynamic = "force-dynamic";

const highlights = [
  {
    icon: MessageSquare,
    title: "Timeline por tópico",
    description:
      "Publicações organizadas com comentários em árvore, imagens, GIFs e links com prévia segura.",
  },
  {
    icon: Users,
    title: "Diretório de membros",
    description:
      "Perfis profissionais com nicho, bio e links de redes sociais ou portfólio para gerar conexões reais.",
  },
  {
    icon: ShieldCheck,
    title: "Privacidade e moderação",
    description:
      "Comunidade fechada, mídia privada e controle total dos seus dados em conformidade com a LGPD.",
  },
];

export default async function HomePage() {
  const accessMode = await getRuntimeAccessMode();
  const isInviteOnly = accessMode === "invite_only";

  return (
    <div className="flex flex-1 flex-col justify-center gap-12 sm:gap-16">
      <section className="max-w-2xl space-y-6">
        <Badge variant="outline" className="gap-1.5 font-mono text-xs">
          {isInviteOnly ? (
            <>
              <Lock className="size-3" aria-hidden="true" />
              Beta fechado por convite
            </>
          ) : (
            "Inscrições abertas"
          )}
        </Badge>

        <div className="space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
            A comunidade fechada para quem vive social media.
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            Um espaço direto ao ponto para profissionais de social media,
            creators e agências trocarem bastidores, repertório e oportunidades
            sem o ruído das redes abertas.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {isInviteOnly ? (
            <>
              <Button size="lg" asChild>
                <Link href="/entrar">
                  Entrar na comunidade
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/cadastro">Tenho um convite</Link>
              </Button>
            </>
          ) : (
            <>
              <Button size="lg" asChild>
                <Link href="/cadastro">
                  Criar conta
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/entrar">Já tenho conta</Link>
              </Button>
            </>
          )}
        </div>
      </section>

      <Separator />

      <section
        aria-label="Recursos principais"
        className="grid gap-4 sm:grid-cols-3"
      >
        {highlights.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="gap-3 py-5 shadow-none">
              <CardHeader className="gap-3 px-5">
                <div className="flex size-8 items-center justify-center rounded-md border bg-muted/40">
                  <Icon className="size-4 text-foreground" aria-hidden="true" />
                </div>
                <CardTitle className="text-base">{item.title}</CardTitle>
              </CardHeader>
              <CardContent className="px-5">
                <CardDescription className="leading-relaxed">
                  {item.description}
                </CardDescription>
              </CardContent>
            </Card>
          );
        })}
      </section>
    </div>
  );
}
