"use client"; // Texto fixo: como arquivo estatico nao vai duas vezes no HTML.

import { type ReactNode, useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { EyesAvatar } from "@/components/brand";
import { BURST_MS, LikeButton, type LikeState } from "@/components/club/like-button";
import { chipClasses } from "@/components/club/segment-picker";
import { GoalWeeks } from "@/components/goals/goal-weeks";
import {
  PROFILE_NICHE_LABELS,
  type ProfileNiche,
  type Segment,
  SEGMENT_LABELS,
} from "@/db/constants";
import { cn } from "@/lib/utils";
import { Conversations } from "./conversations";
import { Panel } from "./panel";
import { LANDING_TITLE, LANDING_WRAP } from "./styles";
import { Visual } from "./visual";

/** Capa de um carrossel: as telas saem uma de tras da outra. */
function CarouselCover() {
  return (
    <div className="absolute inset-0 bg-brand-coral">
      <span className="absolute top-[22%] left-[46%] h-[56%] w-[36%] rounded-xl bg-brand-tomato" />
      <span className="absolute top-[17%] left-[34%] h-[66%] w-[38%] rounded-xl bg-brand-ink" />
      <span className="absolute top-[12%] left-[19%] flex h-[76%] w-[42%] items-end rounded-xl bg-white p-3 font-heading text-xl leading-none font-extrabold text-brand-ink">
        Dói tirar o siso?
      </span>
    </div>
  );
}

function ReelsCover() {
  return (
    <div className="absolute inset-0 bg-brand-yellow">
      <span className="absolute top-[12%] left-1/2 flex h-full w-[46%] -translate-x-1/2 flex-col items-center gap-4 rounded-t-3xl bg-brand-ink px-3 pt-5 text-center font-heading text-xl leading-none font-extrabold text-balance text-white">
        O café antes de abrir
        <span className="flex size-12 items-center justify-center rounded-full bg-brand-tomato">
          <Play className="size-5 translate-x-px fill-current" />
        </span>
      </span>
    </div>
  );
}

const BARS = ["h-[34%]", "h-[52%]", "h-[43%]", "h-full"] as const;

function ReportCover() {
  return (
    <div className="absolute inset-0 bg-brand-blue">
      <span className="absolute bottom-0 left-[14%] flex h-[86%] w-[72%] flex-col justify-between gap-4 rounded-t-xl bg-white px-4 pt-4 font-heading text-xl leading-none font-extrabold text-balance text-brand-ink">
        O que funcionou em março
        <span className="flex h-1/2 items-end gap-2">
          {BARS.map((height, index) => (
            <span
              key={height}
              className={cn(
                "flex-1 rounded-t-md",
                height,
                index === BARS.length - 1 ? "bg-brand-tomato" : "bg-brand-sky"
              )}
            />
          ))}
        </span>
      </span>
    </div>
  );
}

const PROJECTS: readonly {
  title: string;
  seed: string;
  author: string;
  votes: number;
  cover: ReactNode;
}[] = [
  {
    title: "Carrossel de dúvidas para uma clínica",
    seed: "ritanunes",
    author: "Rita Nunes",
    votes: 18,
    cover: <CarouselCover />,
  },
  {
    title: "Reels de bastidor para uma cafeteria",
    seed: "teoprado",
    author: "Teo Prado",
    votes: 24,
    cover: <ReelsCover />,
  },
  {
    title: "Relatório de uma página só",
    seed: "biarocha",
    author: "Bia Rocha",
    votes: 31,
    cover: <ReportCover />,
  },
];

/** O mesmo voto da Vitrine, sem servidor: aqui e so para experimentar. */
function useDemoVote(initialCount: number): LikeState {
  const [liked, setLiked] = useState(false);
  const [touched, setTouched] = useState(false);
  const [bursting, setBursting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  return {
    liked,
    count: initialCount + (liked ? 1 : 0),
    direction: touched ? (liked ? "up" : "down") : null,
    bursting,
    errorMessage: null,
    toggle: () => {
      clearTimeout(timer.current);
      setTouched(true);
      setLiked(!liked);
      setBursting(!liked);
      timer.current = setTimeout(() => setBursting(false), BURST_MS);
      return Promise.resolve();
    },
  };
}

function Project({ item }: { item: (typeof PROJECTS)[number] }) {
  const vote = useDemoVote(item.votes);
  return (
    <li className="flex w-[17rem] shrink-0 snap-start flex-col gap-3 rounded-3xl bg-white p-3 sm:w-auto">
      <div
        aria-hidden="true"
        className="relative aspect-[4/3] overflow-clip rounded-2xl select-none"
      >
        {item.cover}
      </div>
      <h4 className="px-1 font-heading text-xl leading-tight font-extrabold text-balance">
        {item.title}
      </h4>
      <div className="light mt-auto flex items-center gap-2 pl-1">
        <span className="size-7 shrink-0">
          <EyesAvatar
            seed={item.seed}
            mood={vote.bursting ? "love" : undefined}
          />
        </span>
        <span className="min-w-0 flex-1 truncate text-[0.9375rem]">
          {item.author}
        </span>
        <LikeButton like={vote} targetLabel={item.title} vote="text" />
      </div>
    </li>
  );
}

const PEOPLE = {
  ritanunes: { name: "Rita Nunes", niche: "social_media" },
  teoprado: { name: "Teo Prado", niche: "audiovisual" },
  biarocha: { name: "Bia Rocha", niche: "estrategista" },
  caioandrade: { name: "Caio Andrade", niche: "agencia" },
  liamota: { name: "Lia Mota", niche: "creator" },
} as const satisfies Record<string, { name: string; niche: ProfileNiche }>;

const DIRECTORY = [
  { segment: "saude", people: ["ritanunes", "biarocha", "caioandrade"] },
  { segment: "gastronomia", people: ["teoprado", "liamota", "ritanunes"] },
  { segment: "moda", people: ["liamota", "caioandrade", "teoprado"] },
] as const satisfies readonly {
  segment: Segment;
  people: readonly (keyof typeof PEOPLE)[];
}[];

/** O filtro do Explorar, com gente de exemplo. */
function Directory() {
  const [selected, setSelected] = useState(0);
  return (
    <div className="light rounded-3xl bg-white p-3">
      <div role="group" aria-label="Segmento" className="flex flex-wrap gap-2">
        {DIRECTORY.map((item, index) => (
          <button
            key={item.segment}
            type="button"
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
            className={cn(chipClasses, "px-3.5")}
          >
            {SEGMENT_LABELS[item.segment]}
          </button>
        ))}
      </div>
      <ul className="mt-2">
        {DIRECTORY[selected]?.people.map((seed) => (
          <li
            key={`${selected}-${seed}`}
            className="pop-in flex items-center gap-3 p-2"
          >
            <span className="size-11 shrink-0">
              <EyesAvatar seed={seed} />
            </span>
            <span className="min-w-0 leading-snug">
              <strong className="block">{PEOPLE[seed].name}</strong>
              <span className="text-[0.9375rem]">
                {PROFILE_NICHE_LABELS[PEOPLE[seed].niche]}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const NOTICES = [
  {
    seed: "ritanunes",
    name: "Rita Nunes",
    text: "respondeu você: “Funciona se a marca já fala de pausa.”",
  },
  {
    seed: "caioandrade",
    name: "Caio Andrade",
    text: "mencionou você: “isso é com quem entende de vídeo.”",
  },
  {
    seed: "biarocha",
    name: "Bia Rocha e mais 11",
    text: "votaram no seu projeto.",
  },
] as const;

const GOALS = [
  { seed: "ritanunes", name: "Rita", goal: "Fechar dois clientes", weeks: [1, 2, 3] },
  { seed: "caioandrade", name: "Caio", goal: "Atualizar o portfólio", weeks: [1, 2] },
] as const;

/** O que ja funciona no clube, com pecas iguais as do app. */
export function Inside({ children }: { children?: ReactNode }) {
  return (
    <section
      id="por-dentro"
      className={cn(LANDING_WRAP, "scroll-mt-16 py-16 sm:py-24")}
    >
      <h2 className={LANDING_TITLE}>Conheça o Grupinho por dentro</h2>
      <p className="mt-3 text-lg text-pretty text-muted-foreground">
        Tudo isto já funciona, e só membros leem e respondem.
      </p>

      <Conversations />

      <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-5 sm:gap-5 lg:grid-cols-3">
        <Panel
          title="Vitrine de projetos"
          text="Mostre um trabalho e receba voto e opinião de quem é da área."
          className="bg-brand-lilac lg:col-span-3"
        >
          {/* No celular os projetos passam de lado, como na mao. */}
          <ul className="-mx-6 flex snap-x scroll-px-6 gap-3 overflow-x-auto px-6 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0">
            {PROJECTS.map((item) => (
              <Project key={item.title} item={item} />
            ))}
          </ul>
        </Panel>

        <Panel
          title="Pessoas"
          text="Ache quem já atende o mesmo mercado que você."
          className="bg-brand-sky"
        >
          <Directory />
        </Panel>

        <Panel
          title="Avisos"
          text="Saiba quando alguém responder, mencionar você ou votar."
          className="bg-brand-mint"
        >
          <ul className="space-y-2.5">
            {NOTICES.map((notice) => (
              <li
                key={notice.seed}
                className="flex items-start gap-3 rounded-2xl bg-white p-3.5 leading-snug"
              >
                <span className="size-10 shrink-0">
                  <EyesAvatar seed={notice.seed} />
                </span>
                <p className="min-w-0 self-center">
                  <strong>{notice.name}</strong> {notice.text}
                </p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          title="Carteirinha"
          text="Tem o seu nome e vira um vídeo pronto para o story."
          className="bg-brand-yellow [&>div:last-child]:pb-0"
        >
          <Visual name="cards" className="h-76" />
        </Panel>

        <Panel
          title="Metas em dupla"
          text="Você escolhe a meta do mês, e outro membro acompanha até o fim."
          className="lg:col-span-3"
        >
          <ul className="light grid gap-3 sm:gap-5 lg:grid-cols-2">
            {GOALS.map((item) => (
              <li
                key={item.seed}
                className="scroll-drop flex items-center gap-4 rounded-3xl bg-white p-4 sm:p-5"
              >
                <span className="size-14 shrink-0">
                  <EyesAvatar seed={item.seed} />
                </span>
                <div className="min-w-0 flex-1 space-y-2.5">
                  <p className="leading-snug">
                    {item.name}
                    <strong className="block font-heading text-xl leading-tight">
                      {item.goal}
                    </strong>
                  </p>
                  <GoalWeeks firstWeek={1} registered={item.weeks} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      {children}
    </section>
  );
}
