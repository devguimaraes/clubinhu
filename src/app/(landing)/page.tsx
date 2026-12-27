import type { Metadata, Viewport } from "next";
import { ChevronDown } from "lucide-react";
import Link from "@/components/link";
import {
  BRAND_DESCRIPTION,
  BRAND_NAME,
  Logo,
  MemberCard,
  MemberCardBack,
  TiltCard,
} from "@/components/brand";
import { Cases } from "@/components/landing/cases";
import { GamePanel } from "@/components/landing/game-panel";
import { HeroLogo } from "@/components/landing/hero-logo";
import { Inside } from "@/components/landing/inside";
import { JobStrip } from "@/components/landing/job-strip";
import { NextUp } from "@/components/landing/next-up";
import { SiteFooter } from "@/components/landing/site-footer";
import { LANDING_TITLE, LANDING_WRAP } from "@/components/landing/styles";
import { WaitlistForm } from "@/components/landing/waitlist-form";
import { Button } from "@/components/ui/button";
import { getRuntimeAccessMode, getRuntimeSiteOrigin } from "@/lib/runtime";
import { cn } from "@/lib/utils";
import { hasWordGame } from "@/lib/word-game";

export const dynamic = "force-dynamic";

/** Continua o tomate do topo ate a barra do celular. */
export const viewport: Viewport = { themeColor: "#db3a1e" };

const TITLE = `${BRAND_NAME}: comunidade de social media, creators e agências`;

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(await getRuntimeSiteOrigin()),
    title: { absolute: TITLE },
    description: BRAND_DESCRIPTION,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: "/",
      siteName: BRAND_NAME,
      title: TITLE,
      description: BRAND_DESCRIPTION,
      images: [
        {
          url: "/og.png",
          width: 1200,
          height: 630,
          alt: `${BRAND_NAME}: feito para quem vive de social media`,
        },
      ],
    },
    twitter: { card: "summary_large_image" },
  };
}

function faq(isInviteOnly: boolean, hasGame: boolean) {
  return [
    {
      question: "Para quem é?",
      answer:
        "Para quem já trabalha com social media, criação de conteúdo, estratégia, audiovisual ou design. Vale para freela, CLT e agência.",
    },
    {
      question: "Como eu entro?",
      answer: isInviteOnly
        ? "Deixe nome e e-mail na lista. Os convites saem por ordem de chegada, com um link para criar a conta."
        : "Crie a conta, confirme o e-mail e monte o seu perfil.",
    },
    {
      question: "Quanto custa?",
      answer: "Hoje, nada. Entrar e participar é gratuito.",
    },
    {
      question: "O que já funciona?",
      answer:
        hasGame
          ? "As conversas, a Vitrine de projetos, os perfis, a busca por segmento, os avisos, as mensagens diretas, as metas em dupla, a carteirinha e a Palavrinha. Os cases em grupo, as lives, a newsletter e o horário aberto ainda vão estrear."
          : "As conversas, a Vitrine de projetos, os perfis, a busca por segmento, os avisos, as mensagens diretas, as metas em dupla e a carteirinha. Os cases em grupo, as lives, a newsletter, o horário aberto e o jogo ainda vão estrear.",
    },
    {
      question: "Quem lê o que eu escrevo?",
      answer:
        "Só membros. Posts, comentários e perfis não aparecem no Google, e um post só pode ser compartilhado fora daqui se você liberar. Mensagem direta só aparece para quem está na conversa, e a meta do mês fica entre a dupla ou aberta a todos os membros, como você escolher. Se algo passar do limite, denuncie: a equipe analisa, remove e, se precisar, suspende a conta.",
    },
    {
      question: "Preciso postar sempre?",
      answer:
        "Não. Dá para só ler, salvar o que for útil e perguntar quando precisar.",
    },
    {
      question: "Posso apagar os meus dados?",
      answer:
        "Sim. Em Seus dados e conta, você baixa tudo o que publicou ou exclui a conta quando quiser.",
    },
  ];
}

const ANCHORS = [
  { href: "#por-dentro", label: "Por dentro" },
  { href: "#cases", label: "Cases" },
  { href: "#em-breve", label: "Em breve" },
  { href: "#duvidas", label: "Dúvidas" },
] as const;

/** Chamada principal: muda com o modo de acesso, em toda a pagina. */
function JoinButton({
  isInviteOnly,
  variant,
  className,
}: {
  isInviteOnly: boolean;
  variant?: "outline";
  className?: string;
}) {
  return (
    <Button variant={variant} className={className} asChild>
      {isInviteOnly ? (
        <a href="#lista">Pedir convite</a>
      ) : (
        <Link href="/cadastro">Criar conta</Link>
      )}
    </Button>
  );
}

export default async function LandingPage() {
  const [accessMode, origin, hasGame] = await Promise.all([
    getRuntimeAccessMode(),
    getRuntimeSiteOrigin(),
    hasWordGame(),
  ]);
  const isInviteOnly = accessMode === "invite_only";
  const questions = faq(isInviteOnly, hasGame);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${origin}/#organization`,
        name: BRAND_NAME,
        url: `${origin}/`,
        description: BRAND_DESCRIPTION,
      },
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        name: BRAND_NAME,
        url: `${origin}/`,
        inLanguage: "pt-BR",
        publisher: { "@id": `${origin}/#organization` },
      },
    ],
  };

  return (
    <div id="topo" className="landing flex min-h-dvh flex-col overflow-x-clip">
      {/* Bloco de dados: o navegador nao executa, entao nao precisa de nonce. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replaceAll("<", "\\u003c"),
        }}
      />

      <header className="relative isolate flex min-h-[min(100svh,60rem)] flex-col overflow-clip bg-brand-tomato text-white">
        <nav
          aria-label="Principal"
          className={cn(
            LANDING_WRAP,
            "absolute inset-x-0 top-0 z-10 flex h-18 items-center justify-end"
          )}
        >
          <Link
            href="/entrar"
            className="flex min-h-11 items-center rounded-lg px-4 font-bold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-white"
          >
            Entrar
          </Link>
        </nav>
        <div className={cn(LANDING_WRAP, "flex flex-1 flex-col pb-8 sm:pb-12")}>
          <div className="flex flex-1 flex-col justify-center sm:justify-end">
            <HeroLogo />
          </div>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-x-12 gap-y-6 sm:mt-9 lg:flex-nowrap">
            <div className="max-w-[47rem] space-y-3">
              <h1 className="text-[clamp(1.875rem,4.4vw,3.25rem)] leading-[1.08] font-bold text-balance">
                <span className="sr-only">{BRAND_NAME}: </span>Feito para quem
                vive de social media
              </h1>
              <p className="text-lg text-balance">
                Uma comunidade para aprender com quem é do mercado e trocar com
                quem tem a mesma rotina.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3 max-sm:w-full">
              <JoinButton
                isInviteOnly={isInviteOnly}
                className="h-15 bg-white px-7 text-lg text-brand-ink hover:bg-brand-paper focus-visible:ring-brand-ink max-sm:w-full"
              />
              {isInviteOnly ? (
                <Button
                  variant="ghost"
                  className="h-15 border border-white px-7 text-lg text-white hover:bg-white/15 hover:text-white focus-visible:ring-white max-sm:w-full"
                  asChild
                >
                  <Link href="/cadastro">Já tenho convite</Link>
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <div className="sticky top-0 z-40 border-b bg-background">
        <nav
          aria-label="Nesta página"
          className={cn(LANDING_WRAP, "flex h-16 items-center gap-1 sm:gap-2")}
        >
          <a
            href="#topo"
            aria-label="Voltar ao topo"
            className="mr-auto flex min-h-11 items-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <Logo className="w-24 min-[25rem]:w-32" />
          </a>
          {ANCHORS.map((anchor) => (
            <a
              key={anchor.href}
              href={anchor.href}
              className="flex min-h-11 items-center rounded-lg px-3 font-semibold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring max-lg:hidden"
            >
              {anchor.label}
            </a>
          ))}
          <Link
            href="/entrar"
            className="flex min-h-11 items-center rounded-lg px-3 font-semibold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            Entrar
          </Link>
          <JoinButton
            isInviteOnly={isInviteOnly}
            variant="outline"
            className="h-11 px-3.5 sm:px-5"
          />
        </nav>
      </div>

      <main>
        <Inside>{hasGame ? <GamePanel /> : null}</Inside>
        <JobStrip />
        <Cases />
        <NextUp />

        <section
          id="lista"
          className="rings scroll-mt-16 overflow-clip bg-brand-blue text-brand-ink [--rings-at:50%_12rem] [--rings-color:rgb(28_24_48/0.06)] lg:[--rings-at:25%_50%]"
        >
          <div className={cn(
              LANDING_WRAP,
              "flex flex-col items-center gap-12 py-16 sm:py-24 lg:flex-row lg:gap-18"
            )}>
            {isInviteOnly ? (
              <WaitlistForm />
            ) : (
              <>
                <div className="flex w-full justify-center lg:flex-1">
                  <TiltCard
                    className="max-w-72 lg:max-w-88"
                    back={<MemberCardBack color="tomato" />}
                  >
                    <MemberCard color="tomato" alive />
                  </TiltCard>
                </div>
                <div className="w-full space-y-4 lg:flex-1">
                  <h2 className={LANDING_TITLE}>Crie a sua conta</h2>
                  <p className="text-lg">Monte o perfil e já entre na conversa.</p>
                  <Button
                    className="mt-2 h-14 bg-brand-ink px-6 text-base text-white hover:bg-brand-ink/85 focus-visible:ring-white max-sm:w-full"
                    asChild
                  >
                    <Link href="/cadastro">Criar conta</Link>
                  </Button>
                </div>
              </>
            )}
          </div>
        </section>

        <section
          id="duvidas"
          className={cn(
            LANDING_WRAP,
            "grid scroll-mt-16 gap-6 py-20 sm:py-28 lg:grid-cols-[1fr_1.6fr]"
          )}
        >
          <h2 className={LANDING_TITLE}>Perguntas frequentes</h2>
          <div className="divide-y">
            {questions.map((item) => (
              <details key={item.question} className="group">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-lg font-heading text-xl font-bold outline-none focus-visible:ring-[3px] focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <ChevronDown
                    className="size-6 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </summary>
                <p className="pb-5 text-[1.0625rem] text-pretty text-muted-foreground">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
