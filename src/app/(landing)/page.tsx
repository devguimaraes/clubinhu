import type { Metadata } from "next";
import Link from "@/components/link";
import type { ReactNode } from "react";
import {
  BRAND_DESCRIPTION,
  BRAND_NAME,
  Eyes,
  EyesAvatar,
  Logo,
  Mascot,
  MemberCard,
} from "@/components/brand";
import { HeroLogo } from "@/components/landing/hero-logo";
import { WaitlistForm } from "@/components/landing/waitlist-form";
import { Button } from "@/components/ui/button";
import { getRuntimeAccessMode, getRuntimeSiteOrigin } from "@/lib/runtime";
import { cn } from "@/lib/utils";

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
          alt: `${BRAND_NAME}: o clube de quem vive de social, criação e marca`,
        },
      ],
    },
    twitter: { card: "summary_large_image" },
  };
}

const CONVERSATION = [
  { seed: "ritanunes", name: "Rita", text: "Confere se ele abriu o arquivo." },
  {
    seed: "caioandrade",
    name: "Caio",
    text: "Abriu. Respondeu “show”. Só “show”.",
    reply: true,
    isAuthor: true,
  },
  {
    seed: "teoprado",
    name: "Teo",
    text: "“Show” sem exclamação é alteração na sexta às 18h.",
    reply: true,
  },
] as const;

function faq(isInviteOnly: boolean) {
  return [
    {
      question: "Para quem é?",
      answer:
        "Social media, creator, agência, estrategista de conteúdo, audiovisual e design. Se você já leu “só uma alteraçãozinha”, é para você.",
    },
    {
      question: "Como eu entro?",
      answer: isInviteOnly
        ? "Por convite. Ele chega por link: você abre, cria a conta e monta o seu perfil. Sem link, deixe o nome na lista de espera."
        : "Crie a conta, confirme o e-mail e monte o seu perfil. As inscrições estão abertas.",
    },
    {
      question: "O que eu escrevo lá aparece no Google?",
      answer:
        "Não. Timeline, comentários e perfis só abrem para membros. Um post só sai daqui se quem escreveu liberar, um por um, e mesmo assim pedimos aos buscadores que não mostrem.",
    },
    {
      question: "E os meus dados?",
      answer:
        "São seus. Você baixa tudo o que publicou ou apaga a conta quando quiser, sem falar com ninguém.",
    },
  ];
}

function Panel({
  title,
  text,
  className,
  children,
}: {
  title: string;
  text: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex min-h-[30rem] flex-col gap-3 overflow-hidden rounded-[1.75rem] px-6 pt-8 sm:px-8 sm:pt-9",
        className
      )}
    >
      <h2 className="text-3xl leading-[1.1] font-extrabold text-balance">
        {title}
      </h2>
      <p className="text-[1.0625rem]">{text}</p>
      <div className="flex flex-1 items-end justify-center pt-5">{children}</div>
    </section>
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
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      {/* Bloco de dados: o navegador nao executa, entao nao precisa de nonce. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replaceAll("<", "\\u003c"),
        }}
      />

      <header className="bg-brand-tomato text-white">
        <div className="mx-auto max-w-[77.5rem] px-4 pb-10 sm:px-6 sm:pb-14">
          <nav
            aria-label="Principal"
            className="flex h-18 items-center justify-end"
          >
            <Link
              href="/entrar"
              className="flex min-h-11 items-center rounded-lg px-4 font-bold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-white"
            >
              Já sou do grupinho
            </Link>
          </nav>
          <HeroLogo />
          <div className="mt-8 flex flex-wrap items-end justify-between gap-x-12 gap-y-6 sm:mt-9">
            <h1 className="max-w-[45rem] text-[clamp(1.875rem,4.4vw,3.25rem)] leading-[1.08] font-bold text-balance">
              <span className="sr-only">{BRAND_NAME}: </span>O clube de quem
              vive de social, criação e marca.
            </h1>
            <div className="flex flex-wrap gap-3 max-sm:w-full">
              <Button
                className="h-15 bg-white px-7 text-lg text-brand-ink hover:bg-brand-paper focus-visible:ring-brand-ink max-sm:w-full"
                asChild
              >
                {isInviteOnly ? (
                  <a href="#lista">Quero um convite</a>
                ) : (
                  <Link href="/cadastro">Criar conta</Link>
                )}
              </Button>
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

      <main>
        <div className="mx-auto grid max-w-[77.5rem] gap-5 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-3">
          <Panel
            title="Conversa que dá para acompanhar."
            text="Resposta embaixo de resposta, por tópico, sem se perder."
            className="bg-brand-yellow text-brand-ink"
          >
            <ul className="w-full rounded-t-[1.25rem] bg-white px-4 pt-5 pb-3">
              {CONVERSATION.map((item, index) => (
                <li
                  key={item.seed}
                  className={cn(
                    "relative flex gap-3 pb-4 text-[0.9375rem] leading-snug",
                    "reply" in item && "ml-8"
                  )}
                >
                  {"reply" in item ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute -left-4.5 w-3.5 rounded-bl-xl border-b-2 border-l-2 border-brand-blue",
                        index === 1 ? "-top-6 h-10" : "-top-14 h-18"
                      )}
                    />
                  ) : null}
                  <span className="size-8 shrink-0">
                    <EyesAvatar seed={item.seed} />
                  </span>
                  <p>
                    <strong>{item.name}</strong>
                    {"isAuthor" in item ? (
                      <span className="ml-1.5 rounded-full bg-brand-yellow px-2 py-px text-xs font-bold">
                        Autor
                      </span>
                    ) : null}
                    <br />
                    {item.text}
                  </p>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel
            title="O que rola aqui fica aqui."
            text="Só membro lê. Pode perguntar o que você não perguntaria no feed."
            className="bg-brand-ink text-white"
          >
            <div className="flex w-full flex-col items-center gap-8 pb-14">
              <Eyes mood="searching" animated className="w-40 text-brand-blue" />
              <p className="rounded-2xl bg-white px-5 py-3 text-center font-bold text-brand-ink">
                “Quanto vocês cobram por isso?”
              </p>
            </div>
          </Panel>

          <Panel
            title="Live com quem faz. Em breve."
            text="Gente do mercado, assunto difícil e pergunta de membro. Ainda estamos montando o palco."
            className="bg-brand-sky text-brand-ink"
          >
            <Mascot
              name="pauta"
              mood="happy"
              item="microphone"
              className="-mb-4 w-64"
              decorative
            />
          </Panel>
        </div>

        <section
          id="lista"
          className="overflow-hidden bg-brand-blue text-brand-ink"
        >
          <div className="mx-auto flex max-w-[77.5rem] flex-col items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:flex-row lg:gap-18">
            {isInviteOnly ? (
              <WaitlistForm />
            ) : (
              <>
                <div className="w-full max-w-[31rem] -rotate-3 lg:flex-1">
                  <MemberCard />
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

        <section className="mx-auto grid max-w-[77.5rem] gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_2fr]">
          <h2 className="text-4xl leading-none font-extrabold">
            Antes de você perguntar.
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
      </main>

      <footer className="mt-auto bg-brand-ink text-white">
        <div className="mx-auto flex max-w-[77.5rem] flex-wrap items-center justify-between gap-5 px-4 py-9 sm:px-6">
          <Logo className="w-36" />
          <p>Sem guru e sem palestrinha.</p>
        </div>
      </footer>
    </div>
  );
}
