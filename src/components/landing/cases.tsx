import { type EyeMood, Eyes } from "@/components/brand";
import { cn } from "@/lib/utils";
import { LANDING_TITLE, LANDING_WRAP } from "./styles";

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

/** As analises em grupo ainda vao estrear, e o texto diz. */
export function Cases() {
  return (
    <section
      id="cases"
      className={cn(LANDING_WRAP, "scroll-mt-16 py-20 sm:py-28")}
    >
      <h2 className={LANDING_TITLE}>Cases para analisar em grupo</h2>
      <p className="mt-3 text-lg text-pretty text-muted-foreground">
        Uma campanha por vez, com quem trabalha na área. Estreia em breve.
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
    </section>
  );
}
