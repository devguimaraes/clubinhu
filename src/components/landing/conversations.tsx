"use client"; // Texto fixo: como arquivo estatico nao vai duas vezes no HTML.

import { useState } from "react";
import { EyesAvatar } from "@/components/brand";
import { TopicIcon } from "@/components/club/topic-icon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { INITIAL_TOPICS } from "@/db/constants";
import { cn } from "@/lib/utils";
import { PanelTitle } from "./panel";

interface Line {
  seed: string;
  name: string;
  text: string;
}

const CONVERSATIONS: readonly {
  /** O motivo de quem chega, com o topico do clube em que ele cabe. */
  /** Vira id no HTML: sem espaco nem acento. */
  id: string;
  reason: string;
  topic: string;
  question: Line;
  replies: readonly Line[];
}[] = [
  {
    id: "case",
    reason: "Debater um case",
    topic: "bastidores",
    question: {
      seed: "caioandrade",
      name: "Caio Andrade",
      text: "A KitKat pediu uma pausa nos anúncios da Black Friday. Isso funciona para marca menor?",
    },
    replies: [
      {
        seed: "ritanunes",
        name: "Rita Nunes",
        text: "Funciona se a marca já fala de pausa. Ali a ideia veio do próprio produto.",
      },
      {
        seed: "teoprado",
        name: "Teo Prado",
        text: "Eu testaria nos stories antes de levar para a campanha inteira.",
      },
    ],
  },
  {
    id: "referencia",
    reason: "Trocar referência",
    topic: "conteudo",
    question: {
      seed: "ritanunes",
      name: "Rita Nunes",
      text: "Alguém tem referência de carrossel para clínica?",
    },
    replies: [
      {
        seed: "biarocha",
        name: "Bia Rocha",
        text: "Dúvida de paciente na capa e uma resposta por tela. É o que mais salvam.",
      },
      {
        seed: "teoprado",
        name: "Teo Prado",
        text: "Confira a regra do conselho antes de usar foto de paciente.",
      },
    ],
  },
  {
    id: "preco",
    reason: "Falar de preço",
    topic: "geral",
    question: {
      seed: "teoprado",
      name: "Teo Prado",
      text: "Quanto vocês cobram por oito posts e quatro Reels no mês?",
    },
    replies: [
      {
        seed: "caioandrade",
        name: "Caio Andrade",
        text: "Fecho por pacote, com a gravação à parte. Reels com captação dobra o trabalho.",
      },
      {
        seed: "ritanunes",
        name: "Rita Nunes",
        text: "Some as horas de aprovação também. É onde o pacote fura.",
      },
    ],
  },
  {
    id: "indicacao",
    reason: "Pedir indicação",
    topic: "oportunidades",
    question: {
      seed: "biarocha",
      name: "Bia Rocha",
      text: "Preciso de alguém de vídeo em Recife na semana que vem. Quem vocês indicam?",
    },
    replies: [
      {
        seed: "ritanunes",
        name: "Rita Nunes",
        text: "O Teo. Já fizemos três jobs juntos e ele entrega no prazo.",
      },
      {
        seed: "teoprado",
        name: "Teo Prado",
        text: "Estou em Recife e tenho a terça livre. O portfólio está no meu perfil.",
      },
    ],
  },
  {
    id: "rotina",
    reason: "Desabafar da rotina",
    topic: "geral",
    question: {
      seed: "ritanunes",
      name: "Rita Nunes",
      text: "O cliente aprovou na sexta e mudou tudo no domingo à noite. Só queria contar para alguém que entende.",
    },
    replies: [
      {
        seed: "caioandrade",
        name: "Caio Andrade",
        text: "Entendo demais. Semana passada foi comigo, com o post já agendado.",
      },
      {
        seed: "biarocha",
        name: "Bia Rocha",
        text: "Respira. Coloquei no contrato que ajuste só entra em dia útil. Te mostro como ficou.",
      },
    ],
  },
];

const FIRST = CONVERSATIONS[0]?.id ?? "";

/** Escolha o assunto e leia uma conversa. */
export function Conversations() {
  const [openId, setOpenId] = useState(FIRST);

  return (
    <Tabs
      value={openId}
      onValueChange={setOpenId}
      orientation="vertical"
      className="mt-8 gap-0 rounded-[1.75rem] bg-brand-paper p-6 text-brand-ink sm:mt-11 sm:p-10 lg:grid lg:grid-cols-[21rem_1fr] lg:gap-14"
    >
      <div>
        <PanelTitle
          title="Conversas"
          text="Escolha um assunto e veja um exemplo."
        />
        <TabsList
          aria-label="Assuntos das conversas"
          className="mt-6 flex-wrap items-stretch gap-2 overflow-visible border-0 text-brand-ink lg:flex-col lg:flex-nowrap lg:gap-1"
        >
          {CONVERSATIONS.map((item) => (
            <TabsTrigger
              key={item.id}
              value={item.id}
              className="h-12 justify-start rounded-2xl border-0 bg-white px-4 text-base font-semibold focus-visible:ring-inset data-[state=active]:bg-brand-ink data-[state=active]:text-white lg:h-14 lg:bg-transparent lg:px-5 lg:text-lg lg:hover:bg-white lg:data-[state=active]:hover:bg-brand-ink"
            >
              {item.reason}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      {/* Todas na mesma celula: trocar de conversa nao muda a altura. */}
      <div className="mt-7 grid lg:mt-0">
        {CONVERSATIONS.map((item) => {
          const isOpen = item.id === openId;
          return (
            <TabsContent
              key={item.id}
              value={item.id}
              forceMount
              className="rounded-2xl [grid-area:1/1] data-[state=inactive]:invisible"
            >
              <Conversation item={item} isOpen={isOpen} />
            </TabsContent>
          );
        })}
      </div>
    </Tabs>
  );
}

function Conversation({
  item,
  isOpen,
}: {
  item: (typeof CONVERSATIONS)[number];
  isOpen: boolean;
}) {
  const topic = INITIAL_TOPICS.find(({ slug }) => slug === item.topic);
  return (
    <>
      <div className="flex items-center gap-3">
        <span className="size-12 shrink-0">
          <EyesAvatar seed={item.question.seed} />
        </span>
        <div className="min-w-0 leading-snug">
          <p className="font-bold">{item.question.name}</p>
          <p className="flex items-center gap-1.5 text-[0.9375rem]">
            <TopicIcon slug={item.topic} className="size-4 shrink-0" />
            {topic?.name}
          </p>
        </div>
      </div>
      <p className="mt-5 font-heading text-[clamp(1.5rem,2.6vw,2.125rem)]/[1.14] font-bold text-pretty">
        {item.question.text}
      </p>
      <ul className="mt-7 space-y-4">
        {item.replies.map((reply, index) => (
          <li
            key={reply.seed}
            className={cn(
              "flex gap-3 [animation-fill-mode:backwards]",
              isOpen && "pop-in"
            )}
            style={{ animationDelay: `${120 + index * 140}ms` }}
          >
            <span className="size-10 shrink-0">
              <EyesAvatar seed={reply.seed} />
            </span>
            <div className="min-w-0 rounded-2xl rounded-tl-md bg-white px-4 py-3 text-[1.0625rem] leading-snug">
              <p className="font-bold">{reply.name}</p>
              <p>{reply.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
