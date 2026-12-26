"use client";

import type { CSSProperties } from "react";
import { ArrowUp, AtSign, Bell, Check, Heart, Search } from "lucide-react";
import {
  type CardColor,
  type EyeMood,
  Eyes,
  EyesAvatar,
  Logo,
  Mascot,
  MemberCard,
} from "@/components/brand";
import { PROFILE_NICHE_LABELS, type ProfileNiche } from "@/db/constants";
import { cn } from "@/lib/utils";

const ROWS: readonly (readonly { text: string; mood: EyeMood }[])[] = [
  [
    { text: "só uma alteraçãozinha", mood: "tired" },
    { text: "faz um que viralize", mood: "awake" },
    { text: "cabe mais um Reels no pacote?", mood: "doubtful" },
    { text: "é rapidinho", mood: "angry" },
    { text: "meu sobrinho faz", mood: "idle" },
  ],
  [
    { text: "posta ainda hoje?", mood: "awake" },
    { text: "gostei, mas não é isso", mood: "doubtful" },
    { text: "aprovo amanhã sem falta", mood: "searching" },
    { text: "me manda o editável", mood: "angry" },
    { text: "o logo pode ser maior?", mood: "tired" },
  ],
];

const EYE_COLORS = [
  "text-brand-blue",
  "text-brand-yellow",
  "text-brand-coral",
  "text-brand-mint",
  "text-brand-lilac",
] as const;

/** O que todo cliente fala, uma linha para cada lado. */
function Strip() {
  return (
    <div className="strip w-full overflow-clip">
      {ROWS.map((row, rowIndex) => (
        <div
          key={row[0]?.text}
          className={cn(
            "strip-row flex w-max items-center",
            rowIndex === 1 && "mt-3 [animation-direction:reverse] sm:mt-5"
          )}
        >
          {[0, 1].flatMap((copy) =>
            row.map((item, index) => (
              <span
                key={`${copy}-${item.text}`}
                className="flex shrink-0 items-center font-heading text-[clamp(1.875rem,5vw,4rem)] leading-tight font-extrabold whitespace-nowrap"
              >
                {item.text}
                <Eyes
                  mood={item.mood}
                  className={cn(
                    "mx-[0.4em] w-[1.7em]",
                    EYE_COLORS[(index + rowIndex * 2) % EYE_COLORS.length]
                  )}
                />
              </span>
            ))
          )}
        </div>
      ))}
    </div>
  );
}

const CONFESSIONS = [
  "“Quanto vocês cobram no pacote mensal?”",
  "“O cliente atrasou dois meses. Vocês param a entrega?”",
] as const;

function Private() {
  return (
    <div className="w-full pb-9 sm:pb-10">
      <Eyes
        mood="searching"
        animated
        className="mx-auto mb-7 w-36 text-brand-blue"
      />
      <div className="mb-6 flex flex-col gap-2.5 font-bold text-brand-ink">
        {CONFESSIONS.map((line, index) => (
          <p
            key={line}
            className={cn(
              "scroll-drop w-fit rounded-2xl px-4 py-2.5",
              index ? "self-end bg-brand-yellow" : "bg-white"
            )}
          >
            {line}
          </p>
        ))}
      </div>
      <div className="rounded-3xl bg-white/10 p-4">
        <p className="flex items-center gap-2.5 rounded-full bg-white px-4 py-2.5 text-[0.9375rem] text-brand-ink">
          <Search className="size-4 shrink-0" />
          o que falam no grupinho
        </p>
        <p className="px-4 pt-3 text-[0.9375rem]">
          <strong className="block">Nenhum resultado.</strong>A conversa fica
          entre membros.
        </p>
      </div>
    </div>
  );
}

const STORIES = [
  {
    quote: "O que sai do pacote para isso entrar?",
    name: "Teo Prado",
    seed: "teoprado",
    className:
      "translate-x-2 translate-y-8 -rotate-7 pr-7 bg-brand-blue text-brand-ink",
  },
  {
    quote: "Fora do escopo vira orçamento.",
    name: "Caio Andrade",
    seed: "caioandrade",
    className: "z-10 -translate-x-1 rotate-5 bg-brand-tomato text-white",
  },
] as const;

function Stories() {
  return (
    <div className="-mb-8 flex">
      {STORIES.map((story) => (
        <div
          key={story.seed}
          className={cn(
            "flex aspect-9/15 w-[min(44vw,12.5rem)] flex-col rounded-2xl p-4 shadow-[0_20px_40px_-14px_rgb(28_24_48/0.45)]",
            story.className
          )}
        >
          <div className="flex gap-1">
            <span className="h-0.75 flex-1 rounded-full bg-current" />
            <span className="h-0.75 flex-1 rounded-full bg-current opacity-35" />
          </div>
          <Logo className="mt-4 w-18" />
          <p className="mt-auto font-heading text-[1.375rem] leading-[1.05] font-extrabold">
            {story.quote}
          </p>
          <p className="mt-4 mb-7 flex items-center gap-2 text-sm font-semibold">
            <span className="size-7 shrink-0">
              <EyesAvatar seed={story.seed} />
            </span>
            {story.name}
          </p>
        </div>
      ))}
    </div>
  );
}

const FAN: readonly {
  name: string;
  handle: string;
  niche: ProfileNiche;
  color: CardColor;
}[] = [
  { name: "Teo Prado", handle: "teoprado", niche: "audiovisual", color: "blue" },
  { name: "Rita Nunes", handle: "ritanunes", niche: "social_media", color: "tomato" },
  { name: "Caio Andrade", handle: "caioandrade", niche: "creator", color: "ink" },
  { name: "Bia Rocha", handle: "biarocha", niche: "agencia", color: "yellow" },
];

function CardFan() {
  return (
    <div
     
      className="relative -mb-3 h-[min(60vw,19rem)] w-full sm:h-[21rem]"
    >
      {FAN.map((card, index) => {
        const spread = index - (FAN.length - 1) / 2;
        return (
          <div
            key={card.handle}
            className="fan-card w-[min(33vw,11.5rem)]"
            style={
              {
                "--fan-x": `${spread * 58}%`,
                "--fan-r": `${spread * 7}deg`,
              } as CSSProperties
            }
          >
            <MemberCard
              name={card.name}
              handle={card.handle}
              niche={PROFILE_NICHE_LABELS[card.niche]}
              since="dez 2026"
              color={card.color}
            />
          </div>
        );
      })}
    </div>
  );
}

const CHAT = [
  { seed: "ritanunes", text: "pergunta quanto cobrou", className: "bg-white" },
  { seed: "biarocha", text: "alguém salvou esse slide?", className: "bg-brand-yellow" },
  { seed: "teoprado", text: "e se o cliente não aprovar?", className: "bg-white" },
] as const;

function Stage() {
  return (
    <div
     
      className="flex w-full flex-col-reverse items-center gap-6 sm:flex-row sm:items-end sm:justify-between"
    >
      <Mascot
        name="pauta"
        mood="happy"
        item="microphone"
        className="-mb-5 w-52 shrink-0 sm:w-64"
        decorative
      />
      <ul className="flex w-full flex-col gap-2.5 sm:max-w-76 sm:pb-12">
        {CHAT.map((line, index) => (
          <li
            key={line.seed}
            className={cn(
              "scroll-drop flex w-fit items-center gap-2.5 rounded-full py-1.5 pr-4 pl-1.5 text-[0.9375rem] leading-tight font-semibold",
              index === 1 && "sm:self-end",
              line.className
            )}
          >
            <span className="size-8 shrink-0">
              <EyesAvatar seed={line.seed} />
            </span>
            {line.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

const NOTICES = [
  { icon: AtSign, name: "Rita", text: "mencionou você: “quem manja de tráfego é você”" },
  { icon: Heart, name: "Caio e mais 12", text: "curtiram a sua resposta" },
  { icon: Bell, name: "Live hoje, 20h.", text: "Como precificar social media" },
] as const;

function Notices() {
  return (
    <ul className="w-full space-y-2.5 pb-9 sm:pb-10">
      {NOTICES.map((notice) => (
        <li
          key={notice.name}
          className="scroll-drop flex items-center gap-3.5 rounded-2xl bg-white p-3.5 text-[0.9375rem] leading-snug"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-tomato text-white">
            <notice.icon className="size-5" />
          </span>
          <p>
            <strong>{notice.name}</strong> {notice.text}
          </p>
        </li>
      ))}
    </ul>
  );
}

const PEOPLE: readonly { niche: ProfileNiche; seeds: readonly string[] }[] = [
  { niche: "social_media", seeds: ["ritanunes", "gabilins", "joaocosta"] },
  { niche: "creator", seeds: ["caioandrade", "lumoraes"] },
  { niche: "agencia", seeds: ["biarocha", "davimelo", "ninaalves"] },
  { niche: "audiovisual", seeds: ["teoprado", "isareis"] },
];

function People() {
  return (
    <ul className="w-full divide-y divide-brand-ink/15 pb-6">
      {PEOPLE.map(({ niche, seeds }) => (
        <li
          key={niche}
          className="flex min-h-15 items-center justify-between gap-3 font-bold"
        >
          {PROFILE_NICHE_LABELS[niche]}
          <span className="flex gap-1">
            {seeds.map((seed) => (
              <span
                key={seed}
                className="size-9"
              >
                <EyesAvatar seed={seed} />
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

const PROJECTS = [
  { title: "Rebranding da padaria da esquina", votes: 48, color: "bg-brand-tomato", mood: "happy" },
  { title: "Lançamento de delivery só com Reels", votes: 31, color: "bg-brand-blue", mood: "awake" },
] as const;

function Showcase() {
  return (
    <ul className="w-full space-y-3 pb-9 sm:pb-10">
      {PROJECTS.map((project) => (
        <li
          key={project.title}
          className="scroll-drop flex items-center gap-3.5 rounded-2xl bg-white p-3"
        >
          <span
            className={cn(
              "flex size-16 shrink-0 items-center justify-center rounded-xl text-white",
              project.color
            )}
          >
            <Eyes mood={project.mood} className="w-11" />
          </span>
          <p className="min-w-0 flex-1 leading-tight font-bold">
            {project.title}
          </p>
          <span className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-brand-sky py-1.5 text-sm font-bold tabular-nums">
            <ArrowUp className="size-4" />
            {project.votes}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Meetup() {
  return (
    <div className="w-full pb-9 sm:pb-10">
      <div className="scroll-drop flex overflow-clip rounded-2xl bg-white">
        <p className="flex w-22 shrink-0 flex-col items-center justify-center bg-brand-ink py-6 font-heading text-white">
          <span className="text-base font-bold">qui</span>
          <span className="text-4xl leading-none font-extrabold">19h</span>
        </p>
        <div className="min-w-0 flex-1 border-l-2 border-dashed border-brand-ink/25 p-4">
          <p className="font-heading text-xl leading-tight font-extrabold">
            Happy hour de social media
          </p>
          <p className="mt-3 flex w-fit items-center gap-1.5 rounded-full bg-brand-yellow px-3 py-1 text-sm font-bold">
            <Check className="size-4" strokeWidth={3} />
            Eu vou
          </p>
        </div>
      </div>
      <p className="pt-4 text-center font-semibold">
        Rita, Caio e mais 10 já confirmaram.
      </p>
    </div>
  );
}

const VISUALS = {
  strip: Strip,
  private: Private,
  stories: Stories,
  cards: CardFan,
  stage: Stage,
  notices: Notices,
  people: People,
  showcase: Showcase,
  meetup: Meetup,
} as const;

export type VisualName = keyof typeof VISUALS;

export default function Visuals({ name }: { name: VisualName }) {
  const Drawing = VISUALS[name];
  return <Drawing />;
}
