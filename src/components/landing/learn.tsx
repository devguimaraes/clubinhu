import { type EyeMood, Eyes, EyesAvatar } from "@/components/brand";
import { cn } from "@/lib/utils";
import { Panel, PanelTitle } from "./panel";
import { LANDING_TITLE, LANDING_WRAP } from "./styles";
import { Visual } from "./visual";

/**
 * Campanhas reais, so com o que saiu na imprensa (`sources`). Citar a marca
 * nao e parceria: por isso vai o nome em texto, sem logo nem foto dela.
 */
const CASES: readonly {
  brand: string;
  headline: string;
  text: string;
  question: string;
  mood: EyeMood;
  className: string;
  sources: readonly { name: string; href: string }[];
}[] = [
  {
    brand: "Granado",
    headline: "Um perfume virou sobremesa em Paris",
    text: "“Yes, Nós Temos Banana!” teve balanço para foto no Morro da Urca e cardápio próprio em uma padaria francesa.",
    question: "Como fazer um produto virar lugar para postar?",
    mood: "awake",
    className: "bg-brand-yellow text-brand-ink",
    sources: [
      {
        name: "Cosmetic Innovation",
        href: "https://cosmeticinnovation.com.br/granado-promove-ativacao-da-linha-yes-nos-temos-banana-no-bondinho/",
      },
      {
        name: "Academia Brasileira de Marketing",
        href: "https://abramark.com.br/destaques/granado-paris-printemps-copains-yes-nos-temos-banana-2026/",
      },
    ],
  },
  {
    brand: "Reserva",
    headline: "48 horas sem postar para lançar uma coleção",
    text: "Quatro perfis, com mais de 5 milhões de seguidores somados, pararam de propósito.",
    question: "Quando vale a pena ficar em silêncio?",
    mood: "asleep",
    className: "bg-brand-ink text-white",
    sources: [
      {
        name: "Mundo do Marketing",
        href: "https://mundodomarketing.com.br/top-10-melhores-campanhas-de-marketing-de-2026",
      },
    ],
  },
  {
    brand: "O Boticário",
    headline: "40 milhões de views em cinco dias",
    text: "“Despedidas”, do Dia das Mães, partiu do que as pessoas já diziam nas redes sobre o ninho vazio.",
    question: "Como achar um tema assim ouvindo as redes?",
    mood: "love",
    className: "bg-brand-blue text-brand-ink",
    sources: [
      {
        name: "Propmark",
        href: "https://propmark.com.br/anunciantes/dia-das-maes-o-boticario-aposta-no-ninho-vazio-e-viraliza-nas-redes-sociais/",
      },
    ],
  },
];

const SOURCES = CASES.flatMap((item) => item.sources);

const LIVE_THEMES = [
  "Um case grande, do briefing ao resultado",
  "Do comentário à campanha: como ouvir as redes",
  "Preço, escopo e contrato",
  "IA na rotina de conteúdo",
] as const;

const ISSUE = [
  "O que mudou nas redes",
  "O case da quinzena",
  "A palavra do jogo",
  "Quem vem na próxima live",
] as const;

const OPEN_HOUR = [
  "Como organizar as aprovações?",
  "O que mostrar no relatório do mês?",
  "Quando contratar a primeira pessoa?",
] as const;

/** Cases, lives, newsletter e horario aberto: ainda vao estrear, e o texto diz. */
export function Learn() {
  return (
    <section
      id="aprender"
      className={cn(LANDING_WRAP, "scroll-mt-16 py-20 sm:py-28")}
    >
      <h2 className={LANDING_TITLE}>Aprenda com quem está no mercado</h2>
      <p className="mt-3 text-lg text-pretty text-muted-foreground">
        Vamos analisar campanhas como estas em grupo. Os cases, as lives e a
        newsletter estreiam em breve.
      </p>

      <ul className="mt-8 grid gap-4 sm:mt-11 sm:gap-5 lg:grid-cols-3">
        {CASES.map((item) => (
          <li
            key={item.brand}
            className={cn(
              "scroll-settle flex flex-col rounded-[1.75rem] p-6 sm:p-8",
              item.className
            )}
          >
            <p className="flex items-center justify-between gap-4 text-lg font-bold">
              {item.brand}
              <Eyes mood={item.mood} className="w-16 shrink-0" />
            </p>
            <h3 className="mt-8 text-[clamp(1.875rem,2.9vw,2.5rem)] leading-[1.03] font-extrabold text-balance lg:mt-12">
              {item.headline}
            </h3>
            <p className="mt-3 mb-7 text-[1.0625rem] text-pretty">{item.text}</p>
            <p className="mt-auto rounded-2xl bg-white px-4 py-3.5 font-heading text-lg leading-tight font-bold text-balance text-brand-ink">
              {item.question}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-pretty text-muted-foreground">
        Fontes:{" "}
        {SOURCES.map((source, index) => (
          <span key={source.href}>
            <a
              href={source.href}
              target="_blank"
              rel="noreferrer"
              className="rounded-sm underline underline-offset-2 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              {source.name}
            </a>
            {index < SOURCES.length - 2
              ? ", "
              : index === SOURCES.length - 2
                ? " e "
                : ". "}
          </span>
        ))}
        As marcas não têm ligação com o Grupinho.
      </p>

      <div className="mt-10 grid gap-4 sm:mt-12 sm:gap-5 lg:grid-cols-2">
        <article className="scroll-settle grid overflow-clip rounded-[1.75rem] bg-brand-tomato text-white lg:col-span-2 lg:grid-cols-[1fr_1.2fr]">
          <div className="px-6 pt-8 sm:px-10 sm:pt-10 lg:pb-10">
            <PanelTitle
              title="Lives com convidados do mercado"
              text="Eles mostram como trabalham. Você pergunta no chat e pode rever depois."
            />
            <h4 className="mt-8 font-sans font-bold">Temas previstos</h4>
            <ul className="mt-2 divide-y divide-white/30 font-heading text-[1.375rem] leading-tight font-bold">
              {LIVE_THEMES.map((theme) => (
                <li key={theme} className="py-3 text-balance">
                  {theme}
                </li>
              ))}
            </ul>
          </div>
          <Visual
            name="stage"
            className="min-h-[24.875rem] px-6 pt-8 sm:min-h-80 sm:px-10 lg:pl-0"
          />
        </article>

        <Panel
          title="Newsletter a cada 15 dias"
          text="As notícias da área e o que muda no seu trabalho."
          className="[&>div:last-child]:pb-0"
        >
          <Visual name="courier" className="min-h-40 sm:min-h-46" />
          <ul className="relative divide-y divide-brand-ink/15 rounded-t-3xl bg-white px-5 pt-3 pb-5 font-heading text-lg font-bold sm:px-6">
            {ISSUE.map((item) => (
              <li key={item} className="py-3">
                {item}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          title="Horário aberto"
          text="Uma hora por mês com um membro experiente respondendo às suas dúvidas."
        >
          <ul className="space-y-3">
            {OPEN_HOUR.map((question, index) => (
              <li
                key={question}
                className={cn(
                  "scroll-drop w-fit rounded-2xl bg-white px-5 py-3.5 text-[1.0625rem] leading-snug font-semibold text-balance",
                  index === 1 && "sm:ml-10"
                )}
              >
                {question}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center gap-4">
            <span className="size-16 shrink-0">
              <EyesAvatar seed="biarocha" mood="happy" />
            </span>
            <p className="rounded-2xl rounded-bl-md bg-brand-ink px-5 py-3.5 text-[1.0625rem] leading-snug font-semibold text-balance text-white">
              Pode mandar que eu respondo uma por uma.
            </p>
          </div>
        </Panel>
      </div>
    </section>
  );
}
