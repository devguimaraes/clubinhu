import { Check } from "lucide-react";
import { EyesAvatar } from "@/components/brand";
import { cn } from "@/lib/utils";
import { Panel, PanelTitle } from "./panel";
import { LANDING_TITLE, LANDING_WRAP } from "./styles";
import { Visual } from "./visual";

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

const GOALS = [
  { seed: "ritanunes", name: "Rita", goal: "Fechar dois clientes", weeks: 3 },
  { seed: "caioandrade", name: "Caio", goal: "Atualizar o portfólio", weeks: 2 },
] as const;
const WEEKS = [1, 2, 3, 4] as const;

/** Nada disto estreou, e o texto diz. */
export function NextUp() {
  return (
    <section
      id="em-breve"
      className={cn(LANDING_WRAP, "scroll-mt-16 pb-20 sm:pb-28")}
    >
      <h2 className={LANDING_TITLE}>Lives, newsletter e metas</h2>
      <p className="mt-3 text-lg text-pretty text-muted-foreground">
        Também estreiam em breve.
      </p>

      <div className="mt-8 grid gap-4 sm:mt-11 sm:gap-5 lg:grid-cols-2">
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

        <Panel
          title="Metas em dupla"
          text="Você escolhe a meta do mês, e outro membro acompanha até o fim."
          className="lg:col-span-2"
        >
          <ul className="grid gap-3 sm:gap-5 lg:grid-cols-2">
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
    </section>
  );
}
