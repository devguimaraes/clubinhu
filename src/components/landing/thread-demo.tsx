"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle, Minus, Plus } from "lucide-react";
import { EyesAvatar } from "@/components/brand";
import {
  BURST_MS,
  LikeButton,
  type LikeState,
  pillClasses,
} from "@/components/club/like-button";
import { cn } from "@/lib/utils";

/** A mesma curtida do clube, sem servidor. */
function useDemoLike(initial: number): LikeState {
  const [liked, setLiked] = useState(false);
  const [bursting, setBursting] = useState(false);
  const [direction, setDirection] = useState<LikeState["direction"]>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return {
    liked,
    count: initial + (liked ? 1 : 0),
    direction,
    bursting,
    errorMessage: null,
    toggle: async () => {
      window.clearTimeout(timer.current);
      setLiked(!liked);
      setDirection(liked ? "down" : "up");
      setBursting(!liked);
      timer.current = window.setTimeout(() => setBursting(false), BURST_MS);
    },
  };
}

const REPLIES = [
  {
    seed: "caioandrade",
    name: "Caio",
    text: "Mando um aditivo curto: o que entra, quanto custa e a data. Fora do escopo vira orçamento.",
    level: 0,
    likes: 12,
  },
  {
    seed: "ritanunes",
    name: "Rita",
    text: "E quando a resposta é “mas é rapidinho”?",
    level: 1,
    likes: 9,
    isAuthor: true,
  },
  {
    seed: "teoprado",
    name: "Teo",
    text: "Pergunto o que sai do pacote para os dois entrarem. Costuma resolver.",
    level: 1,
    likes: 21,
  },
] as const;

function Reply({
  reply,
  isLast,
}: {
  reply: (typeof REPLIES)[number];
  isLast: boolean;
}) {
  const like = useDemoLike(reply.likes);
  return (
    <li
      className={cn("scroll-drop relative flex gap-2.5 pt-3", reply.level && "ml-9")}
    >
      {reply.level ? (
        <span
          aria-hidden="true"
          className={cn(
            "absolute -left-5 w-3.5 rounded-bl-xl border-b-2 border-l-2 border-[#cfcbdd]",
            isLast ? "-top-20 h-28" : "-top-6 h-14"
          )}
        />
      ) : null}
      <span className={cn("size-8 shrink-0", like.bursting && "avatar-loving")}>
        <EyesAvatar
          seed={reply.seed}
          mood={like.bursting ? "love" : undefined}
        />
      </span>
      <div className="min-w-0 text-[0.9375rem] leading-snug">
        <p className="font-bold">
          {reply.name}
          {"isAuthor" in reply ? (
            <span className="ml-1.5 rounded-full bg-brand-yellow px-2 py-px text-xs">
              Autor
            </span>
          ) : null}
        </p>
        <p>{reply.text}</p>
        <div className="-ml-2 pt-0.5">
          <LikeButton
            like={like}
            targetLabel={`o comentário de ${reply.name}`}
            size="sm"
          />
        </div>
      </div>
    </li>
  );
}

/** Pedaco vivo da timeline: da para curtir e recolher, como la dentro. */
export function ThreadDemo() {
  const like = useDemoLike(38);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="light w-full rounded-t-3xl bg-white p-5 pb-7 text-brand-ink sm:p-6 sm:pb-8">
      <div className="flex gap-3">
        <span className={cn("size-10 shrink-0", like.bursting && "avatar-loving")}>
          <EyesAvatar
            seed="ritanunes"
            mood={like.bursting ? "love" : undefined}
          />
        </span>
        <div className="min-w-0">
          <p className="leading-tight font-bold">Rita Nunes</p>
          <p className="text-sm text-[#625d74]">
            Social Media · 14 min em{" "}
            <strong className="text-brand-ink">Bastidores e Cases</strong>
          </p>
        </div>
      </div>
      <p className="pt-3 text-lg leading-snug">
        O cliente pediu dois Reels a mais no mesmo pacote. Como vocês cobram sem
        azedar a relação?
      </p>
      <div className="flex gap-2 pt-3">
        <LikeButton like={like} targetLabel="o post de Rita" />
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Mostrar comentários" : "Recolher comentários"}
          onClick={() => setCollapsed(!collapsed)}
          className={pillClasses}
        >
          <MessageCircle className="size-[1.125rem]" aria-hidden="true" />
          {REPLIES.length}
          {collapsed ? (
            <Plus className="size-3.5" aria-hidden="true" />
          ) : (
            <Minus className="size-3.5" aria-hidden="true" />
          )}
        </button>
      </div>
      <div className="collapse-rows" data-collapsed={collapsed}>
        <ul>
          {REPLIES.map((reply, index) => (
            <Reply
              key={reply.text}
              reply={reply}
              isLast={index === REPLIES.length - 1}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}
