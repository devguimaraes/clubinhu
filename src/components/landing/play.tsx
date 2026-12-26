import { Check } from "lucide-react";
import { EyesAvatar } from "@/components/brand";
import { cn } from "@/lib/utils";
import { Panel } from "./panel";
import { LANDING_TITLE, LANDING_WRAP } from "./styles";

const WORD = "PAUTA";
const GUESSES = ["MARCA", "VERBA", "PAUTA"] as const;

const GOALS = [
  { seed: "ritanunes", name: "Rita", goal: "Fechar dois clientes", weeks: 3 },
  { seed: "caioandrade", name: "Caio", goal: "Atualizar o portfólio", weeks: 2 },
] as const;
const WEEKS = [1, 2, 3, 4] as const;

const MORE = [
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

/** O que da vontade de voltar. Nada disto estreou, e o texto diz. */
export function Play() {
  return (
    <section
      id="jogos"
      className={cn(LANDING_WRAP, "scroll-mt-16 pb-20 sm:pb-28")}
    >
      <h2 className={LANDING_TITLE}>Jogos, metas e encontros</h2>
      <p className="mt-3 text-lg text-muted-foreground">
        Também estreiam em breve.
      </p>

      <div className="mt-8 grid gap-4 sm:mt-11 sm:gap-5 lg:grid-cols-2">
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

      <dl className="mt-12 grid gap-x-10 gap-y-7 sm:mt-14 sm:grid-cols-3">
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
