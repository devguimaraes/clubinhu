import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Trash2 } from "lucide-react";
import {
  EYE_MOODS,
  Eyes,
  EyesAvatar,
  EyesLoader,
  Logo,
  Mascot,
  MemberCard,
  MemberCardBack,
  TiltCard,
  type EyeMood,
} from "@/components/brand";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { requireAdminOrRedirect } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Design system",
};

const CARD_COLORS = ["tomato", "blue", "ink", "yellow"] as const;

const BRAND_COLORS = [
  { name: "Tomate", className: "bg-brand-tomato text-white", use: "Ação principal e convite" },
  { name: "Azul-pombo", className: "bg-brand-blue text-brand-ink", use: "Pauta e avatares" },
  { name: "Céu", className: "bg-brand-sky text-brand-ink", use: "Fundo leve" },
  { name: "Nanquim", className: "bg-brand-ink text-white", use: "Texto e tema escuro" },
  { name: "Papel", className: "bg-brand-paper text-brand-ink", use: "Carteirinha" },
  { name: "Botão", className: "bg-brand-yellow text-brand-ink", use: "Detalhe" },
] as const;

const SURFACES = [
  { name: "Fundo", className: "bg-background text-foreground" },
  { name: "Suave", className: "bg-muted text-muted-foreground" },
  { name: "Secundário", className: "bg-secondary text-secondary-foreground" },
  { name: "Principal", className: "bg-primary text-primary-foreground" },
  { name: "Exclusão", className: "bg-destructive text-destructive-foreground" },
] as const;

const MOOD_LABELS: Record<EyeMood, string> = {
  idle: "Repouso",
  awake: "Ao vivo",
  searching: "Carregando",
  happy: "Publicado",
  love: "Curtida",
  tired: "Erro",
  doubtful: "Tem certeza?",
  asleep: "Sala fechada",
  angry: "Só figurinha",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-5 border-t pt-6">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

export default async function DesignSystemPage() {
  await requireAdminOrRedirect("/admin/design-system");

  return (
    <div className="space-y-10">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Design system</h1>
        <p className="text-sm text-muted-foreground">
          Peças da identidade visual em uso real. Troque o tema no topo para
          conferir as duas versões.
        </p>
      </div>

      <Section title="Logo e olhos">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-center rounded-lg border p-10">
            <Logo className="w-56" />
          </div>
          <div className="flex items-center justify-center rounded-lg bg-brand-tomato p-10 text-white">
            <Logo className="w-56" />
          </div>
        </div>
        <ul className="grid grid-cols-2 gap-6 rounded-lg bg-brand-blue p-6 text-white sm:grid-cols-3">
          {EYE_MOODS.map((mood) => (
            <li key={mood} className="space-y-2">
              <Eyes mood={mood} className="w-24" />
              <p className="text-sm font-semibold text-brand-ink">
                {MOOD_LABELS[mood]}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Mascotes">
        <div className="grid gap-6 rounded-lg bg-brand-sky p-6 sm:grid-cols-3">
          <Mascot name="prazo" mood="tired" item="coffee" className="mx-auto w-44" />
          <Mascot name="pauta" item="envelope" className="mx-auto w-44" />
          <Mascot name="pitaco" mood="doubtful" className="mx-auto w-44" />
        </div>
        <div className="grid grid-cols-2 items-end gap-6 rounded-lg bg-brand-tomato px-6 pt-6 sm:grid-cols-4">
          <Mascot mood="happy" item="microphone" className="w-full max-w-40" />
          <Mascot mood="love" cheering className="w-full max-w-40" />
          <Mascot mood="awake" item="phone" className="w-full max-w-40" />
          <Mascot mood="searching" crop="peek" className="w-full max-w-40" />
        </div>
      </Section>

      <Section title="Carteirinha">
        <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-4">
          {CARD_COLORS.map((color) => (
            <TiltCard key={color} back={<MemberCardBack color={color} />}>
              <MemberCard
                color={color}
                name="Rita Nunes"
                handle="ritanunes"
                niche="Social Media"
                since="dez 2026"
              />
            </TiltCard>
          ))}
        </div>
      </Section>

      <Section title="Cores">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {BRAND_COLORS.map((color) => (
            <li
              key={color.name}
              className={`flex min-h-24 flex-col justify-between rounded-lg border p-4 ${color.className}`}
            >
              <span className="font-heading text-lg font-bold">{color.name}</span>
              <span className="text-sm">{color.use}</span>
            </li>
          ))}
        </ul>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {SURFACES.map((surface) => (
            <li
              key={surface.name}
              className={`rounded-lg border p-4 text-sm font-semibold ${surface.className}`}
            >
              {surface.name}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Tipografia">
        <div className="space-y-3">
          <p className="font-heading text-5xl leading-none font-extrabold">
            Lá vem o grupinho.
          </p>
          <p className="font-heading text-2xl font-bold">Título de seção</p>
          <p className="max-w-prose text-base leading-relaxed">
            Texto corrido em Schibsted Grotesk, feita para ler muito.
          </p>
          <p className="text-sm text-muted-foreground">Legenda e apoio</p>
          <p className="font-mono text-sm">CODIGO-DE-CONVITE</p>
        </div>
      </Section>

      <Section title="Botões">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Publicar</Button>
          <Button variant="secondary">Salvar rascunho</Button>
          <Button variant="outline">Editar</Button>
          <Button variant="ghost">Cancelar</Button>
          <Button variant="link">Ver regras</Button>
          <Button variant="destructive">
            <Trash2 aria-hidden="true" />
            Apagar
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Pequeno</Button>
          <Button size="lg">Grande</Button>
          <Button loading>Publicando</Button>
          <Button disabled>Desabilitado</Button>
        </div>
      </Section>

      <Section title="Campos">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="ds-handle">Seu arroba</Label>
            <Input id="ds-handle" placeholder="ritanunes" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ds-invalid">Código do convite</Label>
            <Input
              id="ds-invalid"
              defaultValue="ABC"
              aria-invalid="true"
              aria-describedby="ds-invalid-error"
            />
            <p id="ds-invalid-error" className="text-sm text-destructive">
              Esse convite não existe. Confira o código.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ds-post">Post</Label>
            <Textarea id="ds-post" placeholder="Conta pra gente." />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ds-disabled">E-mail</Label>
            <Input id="ds-disabled" defaultValue="rita@exemplo.com" disabled />
          </div>
        </div>
      </Section>

      <Section title="Avisos, selos e abas">
        <div className="space-y-3">
          <Alert>
            <CheckCircle2 aria-hidden="true" />
            <AlertTitle>Post publicado</AlertTitle>
            <AlertDescription>Já está na timeline.</AlertDescription>
          </Alert>
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Caiu aqui</AlertTitle>
            <AlertDescription>Já estamos vendo. Tente de novo.</AlertDescription>
          </Alert>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>Ao vivo</Badge>
          <Badge variant="secondary">Social Media</Badge>
          <Badge variant="outline">Fixado</Badge>
          <Badge variant="destructive">Suspensa</Badge>
        </div>
        <Tabs defaultValue="todos">
          <TabsList>
            <TabsTrigger value="todos">Todos</TabsTrigger>
            <TabsTrigger value="bastidores">Bastidores e Cases</TabsTrigger>
            <TabsTrigger value="ferramentas">Ferramentas e IA</TabsTrigger>
          </TabsList>
          <TabsContent value="todos">Posts de todos os tópicos.</TabsContent>
          <TabsContent value="bastidores">Só bastidores.</TabsContent>
          <TabsContent value="ferramentas">Só ferramentas.</TabsContent>
        </Tabs>
      </Section>

      <Section title="Avatares, cartão e carregamento">
        <div className="flex flex-wrap items-center gap-3">
          {["ritanunes", "caioandrade", "teosantana", "marina", "bruno", "ana"].map(
            (handle) => (
              <Avatar key={handle} className="size-12">
                <AvatarFallback>
                  <EyesAvatar seed={handle} />
                </AvatarFallback>
              </Avatar>
            )
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Silêncio. O Prazo agradece.</CardTitle>
              <CardDescription>Ninguém postou aqui ainda.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button size="sm">Postar oportunidade</Button>
            </CardContent>
          </Card>
          <div className="space-y-3 rounded-xl border p-6">
            <EyesLoader />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      </Section>
    </div>
  );
}
