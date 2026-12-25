import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ThreadDemo } from "./thread-demo";
import { Visual } from "./visual";

function Panel({
  title,
  text,
  tag,
  className,
  children,
}: {
  title: string;
  text: string;
  /** Marca o que ainda nao esta no ar. */
  tag?: string;
  className: string;
  children: ReactNode;
}) {
  return (
    // `clip`, e nao `hidden`: `hidden` viraria a rolagem de referencia das
    // animacoes la de dentro.
    <article
      className={cn(
        "scroll-settle flex flex-col overflow-clip rounded-[1.75rem] px-6 pt-8 sm:px-9 sm:pt-10",
        className
      )}
    >
      {tag ? (
        <p className="mb-3 w-fit rounded-full bg-brand-ink px-3 py-1 text-sm font-bold text-white">
          {tag}
        </p>
      ) : null}
      <h3 className="text-[clamp(1.75rem,2.9vw,2.5rem)] leading-[1.05] font-extrabold text-balance">
        {title}
      </h3>
      <p className="mt-3 max-w-md text-[1.0625rem] text-pretty">{text}</p>
      <div className="flex flex-1 items-end justify-center pt-8">{children}</div>
    </article>
  );
}

/** Tudo o que o clube faz. O que ainda nao estreou leva etiqueta. */
export function Features() {
  return (
    <section
      id="o-que-tem"
      className="mx-auto max-w-[77.5rem] scroll-mt-16 px-4 pb-16 sm:px-6 sm:pb-24"
    >
      <h2 className="mb-8 text-[clamp(2.375rem,5vw,3.75rem)] leading-none font-extrabold sm:mb-11">
        O que tem lá dentro.
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <Panel
          title="Conversa que dá para acompanhar."
          text="Resposta embaixo de resposta, cada assunto no seu tópico. Pode mexer, essa aqui funciona."
          className="bg-brand-yellow text-brand-ink lg:col-span-7"
        >
          <ThreadDemo />
        </Panel>
        <Panel
          title="O que rola aqui fica aqui."
          text="Só membro lê. Pode perguntar o que você não perguntaria no feed."
          className="bg-brand-ink text-white lg:col-span-5"
        >
          <Visual name="private" className="min-h-[25.75rem] lg:min-h-98" />
        </Panel>
        <Panel
          title="Boa demais para ficar só aqui?"
          text="Um toque e o post vira vídeo de story. Só sai se quem escreveu liberar."
          className="bg-brand-coral text-brand-ink lg:col-span-5"
        >
          <Visual name="stories" className="min-h-[calc(min(44vw,12.5rem)*1.667-2rem)]" />
        </Panel>
        <Panel
          title="Uma carteirinha para se achar."
          text="Holográfica, com selo de verificado e a sua cor. Gira, brilha e vai para o story em vídeo."
          className="bg-brand-lilac text-brand-ink lg:col-span-7"
        >
          <Visual name="cards" className="min-h-[calc(min(60vw,19rem)-0.75rem)] sm:min-h-81" />
        </Panel>
        <Panel
          tag="Estreia em breve"
          title="Live com quem faz."
          text="Palco, chat e replay já estão montados. Falta o Pauta escolher a primeira conversa."
          className="bg-brand-blue text-brand-ink lg:col-span-7"
        >
          <Visual name="stage" className="min-h-[24.875rem] sm:min-h-68" />
        </Panel>
        <Panel
          title="Só te chama quando é com você."
          text="Menção, resposta, curtida e live num lugar só. Sem bolinha vermelha à toa."
          className="bg-brand-mint text-brand-ink lg:col-span-5"
        >
          <Visual name="notices" className="min-h-66" />
        </Panel>
        <Panel
          title="Gente para indicar."
          text="Precisa de alguém de vídeo? Filtra os membros por área e chama."
          className="bg-brand-paper text-brand-ink lg:col-span-4"
        >
          <Visual name="people" className="min-h-66" />
        </Panel>
        <Panel
          tag="Em breve"
          title="Vitrine de projeto."
          text="Você mostra o que fez, o grupinho vota. Um voto por pessoa."
          className="bg-brand-sky text-brand-ink lg:col-span-4"
        >
          <Visual name="showcase" className="min-h-56" />
        </Panel>
        <Panel
          tag="Em breve"
          title="Encontro marcado."
          text="Agenda com confirmação de presença, para a conversa sair da tela."
          className="bg-brand-coral text-brand-ink lg:col-span-4"
        >
          <Visual name="meetup" className="min-h-47" />
        </Panel>
      </div>
    </section>
  );
}
