import type { Metadata } from "next";
import Link from "@/components/link";
import {
  BRAND_DESCRIPTION,
  BRAND_NAME,
  Logo,
  MemberCard,
  MemberCardBack,
  TiltCard,
} from "@/components/brand";
import { Features } from "@/components/landing/features";
import { FinalCall } from "@/components/landing/final-call";
import { HeroLogo } from "@/components/landing/hero-logo";
import { JobStrip } from "@/components/landing/job-strip";
import { Manifesto } from "@/components/landing/manifesto";
import { Topics } from "@/components/landing/topics";
import { WaitlistForm } from "@/components/landing/waitlist-form";
import { Button } from "@/components/ui/button";
import { getRuntimeAccessMode, getRuntimeSiteOrigin } from "@/lib/runtime";

export const dynamic = "force-dynamic";

const TITLE = `${BRAND_NAME} | Comunidade de social media, creators e agências`;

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
          alt: `${BRAND_NAME}: a comunidade de quem trabalha com social media`,
        },
      ],
    },
    twitter: { card: "summary_large_image" },
  };
}

function faq(isInviteOnly: boolean) {
  return [
    {
      question: "Para quem é?",
      answer:
        "Para quem já trabalha com social media, criação de conteúdo, estratégia, audiovisual ou design. Vale para freela, CLT e agência.",
    },
    {
      question: "Como eu entro?",
      answer: isInviteOnly
        ? "Por convite. Deixe nome e e-mail na lista e, quando for a sua vez, você recebe um link para criar a conta. Se alguém já mandou um convite para você, é só abrir."
        : "Crie a conta, confirme o e-mail e monte o seu perfil. As inscrições estão abertas.",
    },
    {
      question: "Quanto custa?",
      answer: "Hoje, nada. Entrar e participar é gratuito.",
    },
    {
      question: "Preciso postar sempre?",
      answer:
        "Não. Dá para só ler, salvar o que for útil e perguntar quando precisar.",
    },
    {
      question: "O que eu escrevo lá aparece no Google?",
      answer:
        "Não. Posts, comentários e perfis só abrem para membros. Um post só pode ser compartilhado fora daqui se quem escreveu liberar, um por um. Mesmo assim, pedimos aos buscadores que não mostrem.",
    },
    {
      question: "E os meus dados?",
      answer:
        "São seus. Nas configurações, você baixa tudo o que publicou ou exclui a conta quando quiser.",
    },
  ];
}

const ANCHORS = [
  { href: "#assuntos", label: "Assuntos" },
  { href: "#funcionalidades", label: "Funcionalidades" },
  { href: "#duvidas", label: "Dúvidas" },
] as const;

/** Chamada principal: muda com o modo de acesso, em toda a pagina. */
function JoinButton({
  isInviteOnly,
  className,
}: {
  isInviteOnly: boolean;
  className?: string;
}) {
  return (
    <Button className={className} asChild>
      {isInviteOnly ? (
        <a href="#lista">Pedir convite</a>
      ) : (
        <Link href="/cadastro">Criar conta</Link>
      )}
    </Button>
  );
}

export default async function LandingPage() {
  const [accessMode, origin] = await Promise.all([
    getRuntimeAccessMode(),
    getRuntimeSiteOrigin(),
  ]);
  const isInviteOnly = accessMode === "invite_only";
  const questions = faq(isInviteOnly);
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

      <header className="relative isolate overflow-clip bg-brand-tomato text-white">
        <div className="mx-auto max-w-[77.5rem] px-4 pb-10 sm:px-6 sm:pb-14">
          <nav
            aria-label="Principal"
            className="absolute inset-x-0 top-0 z-10 mx-auto flex h-18 max-w-[77.5rem] items-center justify-end px-4 sm:px-6"
          >
            <Link
              href="/entrar"
              className="flex min-h-11 items-center rounded-lg px-4 font-bold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-white"
            >
              Já sou membro
            </Link>
          </nav>
          <HeroLogo />
          <div className="mt-8 flex flex-wrap items-end justify-between gap-x-12 gap-y-6 sm:mt-9 lg:flex-nowrap">
            <div className="max-w-[45rem] space-y-3">
              <h1 className="text-[clamp(1.875rem,4.4vw,3.25rem)] leading-[1.08] font-bold text-balance">
                <span className="sr-only">{BRAND_NAME}: </span>A comunidade de
                quem trabalha com social media.
              </h1>
              <p className="max-w-xl text-lg text-pretty">
                Um lugar fechado para falar de preço, cliente, referência e job
                com quem faz o mesmo que você.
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
          className="mx-auto flex h-16 max-w-[77.5rem] items-center gap-2 px-4 sm:px-6"
        >
          <a
            href="#topo"
            aria-label="Voltar ao topo"
            className="mr-auto rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <Logo className="w-32" />
          </a>
          {ANCHORS.map((anchor) => (
            <a
              key={anchor.href}
              href={anchor.href}
              className="flex min-h-11 items-center rounded-lg px-3 font-semibold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring max-md:hidden"
            >
              {anchor.label}
            </a>
          ))}
          <JoinButton isInviteOnly={isInviteOnly} className="ml-2 h-11 px-5" />
        </nav>
      </div>

      <main>
        <JobStrip />
        <Manifesto />
        <Topics />
        <Features />

        <section
          id="lista"
          className="rings scroll-mt-16 overflow-clip bg-brand-blue text-brand-ink [--rings-at:50%_12rem] [--rings-color:rgb(28_24_48/0.06)] lg:[--rings-at:25%_50%]"
        >
          <div className="mx-auto flex max-w-[77.5rem] flex-col items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:flex-row lg:gap-18">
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
                  <h2 className="text-[clamp(2.375rem,5vw,3.75rem)] leading-none font-extrabold text-balance">
                    Falta o seu nome aqui.
                  </h2>
                  <p className="max-w-lg text-lg">
                    Você cria a conta, monta o perfil e já pode postar.
                  </p>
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
          className="mx-auto grid max-w-[77.5rem] scroll-mt-16 gap-8 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1fr_1.6fr]"
        >
          <h2 className="text-[clamp(2.375rem,5vw,3.75rem)] leading-none font-extrabold text-balance">
            Perguntas frequentes.
          </h2>
          <dl className="divide-y border-y">
            {questions.map((item) => (
              <div key={item.question} className="py-5">
                <dt className="font-heading text-xl font-bold">
                  {item.question}
                </dt>
                <dd className="mt-1.5 max-w-2xl text-[1.0625rem] text-muted-foreground">
                  {item.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <FinalCall
          text={
            isInviteOnly
              ? "Peça o convite e entre quando for a sua vez."
              : "Crie a conta e já entre na conversa."
          }
        >
          <JoinButton
            isInviteOnly={isInviteOnly}
            className="h-15 bg-white px-8 text-lg text-brand-ink hover:bg-brand-paper focus-visible:ring-brand-blue"
          />
        </FinalCall>
      </main>

      <footer className="mt-auto border-t border-white/15 bg-brand-ink text-white">
        <div className="mx-auto flex max-w-[77.5rem] flex-wrap items-center justify-between gap-5 px-4 py-9 sm:px-6">
          <Logo className="w-36" />
          <p>A comunidade de quem trabalha com social media.</p>
        </div>
      </footer>
    </div>
  );
}
