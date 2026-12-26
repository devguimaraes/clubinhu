import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { EyesAvatar } from "@/components/brand";
import { cn } from "@/lib/utils";
import { LANDING_TITLE, LANDING_WRAP } from "./styles";
import { Visual } from "./visual";

const LIVE_THEMES = [
  "Um case, do briefing ao resultado",
  "Preço, escopo e contrato",
  "Limites com o cliente",
  "IA na rotina de conteúdo",
] as const;

const CASE_STEPS = [
  { name: "Contexto", text: "Delivery de bairro, sem verba de mídia." },
  { name: "Objetivo", text: "Vender já no primeiro mês." },
  { name: "O que funcionou", text: "O prato pronto nos três primeiros segundos." },
  { name: "O que não funcionou", text: "Faltou motivo para pedir de novo." },
] as const;

const ISSUE = [
  "O que mudou nas redes",
  "O case da quinzena",
  "A palavra do jogo",
  "Quem vem na próxima live",
] as const;

const WORD = "PAUTA";
const GUESSES = ["MARCA", "VERBA", "PAUTA"] as const;

const GOALS = [
  { seed: "ritanunes", name: "Rita", goal: "Fechar dois clientes", weeks: 3 },
  { seed: "caioandrade", name: "Caio", goal: "Atualizar o portfólio", weeks: 2 },
] as const;
const WEEKS = [1, 2, 3, 4] as const;

const MORE = [
  {
    name: "Horário aberto",
    text: "Uma hora por mês com um membro experiente, para tirar dúvidas.",
  },
  {
    name: "Conversa por segmento",
    text: "Saúde, gastronomia, moda: fale com quem atende o mesmo mercado.",
  },
  {
    name: "Vitrine de projetos",
    text: "Publique um trabalho e receba o voto de quem é da área.",
  },
  {
    name: "Encontros",
    text: "Agenda para conhecer o pessoal fora da tela.",
  },
] as const;

function Panel({
  title,
  text,
  className,
  children,
}: {
  title: string;
  text: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    // `clip`, e nao `hidden`: `hidden` viraria a rolagem de referencia das
    // animacoes la de dentro.
    <article
      className={cn(
        "scroll-settle flex flex-col overflow-clip rounded-[1.75rem] bg-brand-paper px-6 pt-8 text-brand-ink sm:px-10 sm:pt-10",
        className
      )}
    >
      <PanelTitle title={title} text={text} />
      <div className="flex flex-1 flex-col justify-end pt-7 pb-8 sm:pb-10">
        {children}
      </div>
    </article>
  );
}

function PanelTitle({ title, text }: { title: string; text: string }) {
  return (
    <>
      <h3 className="text-[clamp(1.75rem,2.9vw,2.5rem)] leading-[1.05] font-extrabold text-balance">
        {title}
      </h3>
      <p className="mt-2.5 text-[1.0625rem] text-pretty">{text}</p>
    </>
  );
}

/** Convidados, cases, newsletter e jogo: ainda nao estrearam, e o titulo diz. */
export function Program() {
  return (
    <section
      id="programacao"
      className={cn(LANDING_WRAP, "scroll-mt-16 py-20 sm:py-28")}
    >
      <h2 className={cn(LANDING_TITLE, "mb-8 sm:mb-11")}>
        O que estamos preparando
      </h2>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        <article className="scroll-settle grid overflow-clip rounded-[1.75rem] bg-brand-tomato text-white lg:col-span-2 lg:grid-cols-[1fr_1.2fr]">
          <div className="px-6 pt-8 sm:px-10 sm:pt-10 lg:pb-10">
            <PanelTitle
              title="Lives com convidados do mercado"
              text="Eles mostram como trabalham. Você pergunta no chat e pode rever depois."
            />
            <h4 className="mt-8 font-sans font-bold">Temas previstos</h4>
            <ul className="mt-2 divide-y divide-white/30 font-heading text-[1.375rem] leading-tight font-bold">
              {LIVE_THEMES.map((theme) => (
                <li key={theme} className="py-3">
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
          title="Cases analisados em grupo"
          text="Uma campanha por vez, que deu certo ou que deu errado."
        >
          <div className="rounded-3xl bg-white p-5 sm:p-6">
            <p className="font-heading text-xl font-extrabold">
              Exemplo: delivery que vendeu só com Reels
            </p>
            <dl className="mt-4 space-y-3 leading-snug">
              {CASE_STEPS.map((step) => (
                <div key={step.name}>
                  <dt className="font-bold">{step.name}</dt>
                  <dd>{step.text}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 rounded-2xl bg-brand-yellow px-4 py-3 font-heading text-lg leading-tight font-bold">
              O que você faria diferente?
            </p>
          </div>
        </Panel>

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
          title="Jogo de palavras da área"
          text="Uma palavra por rodada, igual para todo mundo. Mostre em quantas tentativas você acertou."
        >
          <div aria-hidden="true" className="mx-auto grid w-full max-w-88 gap-2">
            {GUESSES.map((guess) => (
              <div key={guess} className="scroll-drop grid grid-cols-5 gap-2">
                {[...guess].map((letter, index) => (
                  <span
                    key={`${guess}-${index}`}
                    className={cn(
                      "flex aspect-square items-center justify-center rounded-full font-heading text-[clamp(1.5rem,6vw,2rem)] font-extrabold",
                      WORD[index] === letter
                        ? "bg-brand-ink text-white"
                        : "bg-white"
                    )}
                  >
                    {letter}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          title="Metas em dupla"
          text="Você escolhe a meta do mês, e outro membro acompanha até o fim."
        >
          <ul className="space-y-3">
            {GOALS.map((item) => (
              <li
                key={item.seed}
                className="scroll-drop flex items-center gap-4 rounded-3xl bg-white p-4 sm:p-5"
              >
                <span className="size-14 shrink-0">
                  <EyesAvatar seed={item.seed} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="leading-snug">
                    {item.name}
                    <strong className="block font-heading text-xl leading-tight">
                      {item.goal}
                    </strong>
                  </p>
                  <p className="sr-only">
                    {item.weeks} de {WEEKS.length} semanas cumpridas
                  </p>
                  <span aria-hidden="true" className="mt-2.5 flex gap-1.5">
                    {WEEKS.map((week) => (
                      <span
                        key={week}
                        className={cn(
                          "flex size-7 items-center justify-center rounded-full",
                          week <= item.weeks
                            ? "bg-brand-ink text-white"
                            : "bg-brand-paper"
                        )}
                      >
                        {week <= item.weeks ? (
                          <Check className="size-4" strokeWidth={3} />
                        ) : null}
                      </span>
                    ))}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <dl className="mt-12 grid gap-x-10 gap-y-7 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4">
        {MORE.map((item) => (
          <div key={item.name}>
            <dt className="font-heading text-xl font-bold">{item.name}</dt>
            <dd className="mt-1 text-[1.0625rem] text-pretty text-muted-foreground">
              {item.text}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
