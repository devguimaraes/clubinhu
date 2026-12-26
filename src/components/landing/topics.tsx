import { TopicIcon, topicTint } from "@/components/club/topic-icon";
import { INITIAL_TOPICS } from "@/db/constants";
import { cn } from "@/lib/utils";

/** Um exemplo de conversa para cada topico do clube, pelo slug. */
const EXAMPLES: Readonly<Record<string, string>> = {
  geral: "Quanto vocês cobram por oito posts e quatro Reels no mês?",
  estrategia: "O alcance caiu. Vocês mexem no formato ou na frequência?",
  conteudo: "Alguém tem referência de carrossel para clínica?",
  ferramentas: "Onde vocês aprovam post com o cliente sem ser por áudio?",
  bastidores: "Perdi um contrato por causa do escopo. Conto como foi.",
  oportunidades: "Preciso de alguém de vídeo em Recife na semana que vem.",
};

/** Os topicos do clube, contados pelo que se pergunta em cada um. */
export function Topics() {
  return (
    <section
      id="assuntos"
      className="mx-auto max-w-[77.5rem] scroll-mt-16 px-4 pb-20 sm:px-6 sm:pb-32"
    >
      <h2 className="text-[clamp(2.375rem,5vw,3.75rem)] leading-none font-extrabold text-balance">
        Assunto de quem é da área.
      </h2>
      <p className="mt-4 mb-8 max-w-xl text-lg text-pretty text-muted-foreground sm:mb-11">
        Cada conversa fica num tópico, como nestes exemplos.
      </p>
      <ul className="divide-y border-y">
        {INITIAL_TOPICS.map((topic, index) => (
          <li
            key={topic.slug}
            className="grid gap-x-8 gap-y-3 py-6 md:grid-cols-[17rem_1fr] md:items-center md:py-7"
          >
            <p className="flex items-center gap-3 font-semibold">
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl text-brand-ink",
                  topicTint(index)
                )}
              >
                <TopicIcon slug={topic.slug} className="size-5" />
              </span>
              {topic.name}
            </p>
            <p className="font-heading text-[clamp(1.5rem,2.3vw,1.9375rem)] leading-[1.12] font-bold text-balance">
              {EXAMPLES[topic.slug] ?? topic.description}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
