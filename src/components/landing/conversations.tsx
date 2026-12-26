"use client"; // Texto fixo: como arquivo estatico nao vai duas vezes no HTML.

import { useState } from "react";
import { EyesAvatar } from "@/components/brand";
import { TopicIcon } from "@/components/club/topic-icon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { INITIAL_TOPICS } from "@/db/constants";
import { cn } from "@/lib/utils";
import { LANDING_TITLE, LANDING_WRAP } from "./styles";

interface Line {
  seed: string;
  name: string;
  text: string;
}

const CONVERSATIONS: readonly {
  /** O motivo de quem chega, com o topico do clube em que ele cabe. */
  reason: string;
  topic: string;
  question: Line;
  replies: readonly Line[];
}[] = [
  {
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

const FIRST = CONVERSATIONS[0]?.reason ?? "";

const TOOLS = [
  {
    name: "Vitrine de projetos",
    text: "Publique um trabalho e receba o voto e a opinião de quem é da área.",
  },
  {
    name: "Busca",
    text: "Encontre uma conversa antiga, ou alguém de vídeo, design ou agência para o próximo job.",
  },
  {
    name: "Avisos",
    text: "Saiba quando alguém responder ou mencionar você.",
  },
  {
    name: "Carteirinha e story",
    text: "Mostre que faz parte com um vídeo pronto para o Instagram.",
  },
] as const;

/** O que se ganha no dia a dia: escolha o motivo e leia uma conversa. */
export function Conversations() {
  const [reason, setReason] = useState(FIRST);

  return (
    <section
      id="conversas"
      className={cn(LANDING_WRAP, "scroll-mt-16 py-20 sm:py-28")}
    >
      <h2 className={LANDING_TITLE}>Troque com quem vive a mesma rotina</h2>
      <p className="mt-3 text-lg text-muted-foreground">
        Só membros leem e respondem. Escolha um motivo e veja um exemplo.
      </p>

      <Tabs
        value={reason}
        onValueChange={setReason}
        orientation="vertical"
        className="mt-8 gap-5 sm:mt-11 lg:grid lg:grid-cols-[19rem_1fr] lg:gap-10"
      >
        <TabsList
          aria-label="Motivos para conversar"
          className="flex-wrap items-stretch gap-2 overflow-visible border-0 lg:flex-col lg:flex-nowrap lg:gap-1"
        >
          {CONVERSATIONS.map((item) => (
            <TabsTrigger
              key={item.reason}
              value={item.reason}
              className="h-12 justify-start rounded-2xl border-0 bg-muted px-4 text-base font-semibold text-foreground focus-visible:ring-inset data-[state=active]:bg-brand-ink data-[state=active]:text-white lg:h-15 lg:bg-transparent lg:px-5 lg:text-lg lg:hover:bg-muted lg:data-[state=active]:hover:bg-brand-ink dark:data-[state=active]:bg-white dark:data-[state=active]:text-brand-ink"
            >
              {item.reason}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Todas na mesma celula: trocar de conversa nao muda a altura. */}
        <div className="grid rounded-[1.75rem] bg-brand-paper text-brand-ink">
          {CONVERSATIONS.map((item) => {
            const isOpen = item.reason === reason;
            return (
              <TabsContent
                key={item.reason}
                value={item.reason}
                forceMount
                className="rounded-[1.75rem] p-6 [grid-area:1/1] data-[state=inactive]:invisible sm:p-10"
              >
                <Conversation item={item} isOpen={isOpen} />
              </TabsContent>
            );
          })}
        </div>
      </Tabs>

      <dl className="mt-14 grid gap-x-10 gap-y-7 sm:mt-16 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map((tool) => (
          <div key={tool.name}>
            <dt className="font-heading text-xl font-bold">{tool.name}</dt>
            <dd className="mt-1 text-[1.0625rem] text-pretty text-muted-foreground">
              {tool.text}
            </dd>
          </div>
        ))}
      </dl>
    </section>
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
