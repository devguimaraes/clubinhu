import { cn } from "@/lib/utils";
import { LANDING_TITLE, LANDING_WRAP } from "./styles";
import { Visual } from "./visual";

const PLANS = [
  {
    title: "Lives com convidados do mercado",
    text: "Eles mostram como trabalham. Você pergunta no chat e pode rever depois.",
  },
  {
    title: "Newsletter a cada 15 dias",
    text: "As notícias da área e o que muda no seu trabalho.",
  },
  {
    title: "Horário aberto",
    text: "Uma hora por mês com um membro experiente respondendo às suas dúvidas.",
  },
] as const;

/** Nada disto estreou, e o titulo diz. */
export function NextUp() {
  return (
    <section
      id="em-breve"
      className={cn(LANDING_WRAP, "scroll-mt-20 pb-20 sm:pb-28")}
    >
      <div className="scroll-settle grid overflow-clip rounded-[1.75rem] bg-brand-tomato text-white lg:grid-cols-[1.4fr_1fr]">
        <div className="px-6 pt-9 sm:px-10 sm:pt-12 lg:pb-12">
          <h2 className={LANDING_TITLE}>Também vem aí</h2>
          <ul className="mt-6 divide-y divide-white/30">
            {PLANS.map((plan) => (
              <li key={plan.title} className="py-5 last:pb-0">
                <h3 className="text-2xl leading-tight font-extrabold text-balance">
                  {plan.title}
                </h3>
                <p className="mt-1.5 text-[1.0625rem] text-pretty">
                  {plan.text}
                </p>
              </li>
            ))}
          </ul>
        </div>
        <Visual name="host" className="min-h-60 pt-8 sm:min-h-72" />
      </div>
    </section>
  );
}
