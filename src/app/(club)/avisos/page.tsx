import type { Metadata } from "next";
import Link from "@/components/link";
import type { ReactNode } from "react";
import { Eyes, Mascot } from "@/components/brand";
import { EmptyState } from "@/components/club/empty-state";
import { MemberAvatar } from "@/components/club/member-avatar";
import { MarkNoticesSeen } from "@/components/club/notices-provider";
import { PageTitle } from "@/components/club/page-title";
import { RelativeTime } from "@/components/club/relative-time";
import { GOAL_OUTCOME_LABELS } from "@/db/constants";
import { monthName } from "@/lib/goal-month";
import { formatLiveWhen } from "@/lib/live-view";
import { resolveAvatarUrls } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireCardholderOrRedirect } from "@/lib/server-guards";
import { cn } from "@/lib/utils";
import { listNotices, type Notice } from "@/modules/notices";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Avisos",
};

const EXCERPT_MAX = 90;

function excerpt(text: string, fallback: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (!flat) {
    return fallback;
  }
  return flat.length > EXCERPT_MAX
    ? `“${flat.slice(0, EXCERPT_MAX).trimEnd()}…”`
    : `“${flat}”`;
}

function likersLabel(names: readonly string[], total: number): string {
  const rest = total - names.length;
  if (rest > 0) {
    return `${names.join(", ")} e mais ${rest}`;
  }
  return names.join(" e ");
}

function noticeHref(notice: Notice): string {
  switch (notice.kind) {
    case "reply":
      return `/posts/${notice.postId}?conversa=${notice.commentId}`;
    case "mention":
    case "like":
      return notice.commentId
        ? `/posts/${notice.postId}?conversa=${notice.commentId}`
        : `/posts/${notice.postId}`;
    case "live":
      return notice.status === "live" ? `/lives/${notice.liveId}` : "/lives";
    case "goal":
    case "goalReminder":
      return `/metas?mes=${notice.month}`;
    case "welcome":
      return "/onboarding";
  }
}

function goalText(notice: Extract<Notice, { kind: "goal" }>): string {
  const month = monthName(notice.month, new Date());
  switch (notice.event) {
    case "invited":
      return `convidou você para a dupla de ${month}.`;
    case "accepted":
      return `aceitou o convite. Vocês são dupla em ${month}.`;
    case "declined":
      return `não vai poder ser a sua dupla em ${month}.`;
    case "left":
      return `saiu da dupla de ${month}. A sua meta continua.`;
    case "checkedIn":
      return `registrou a semana: ${excerpt(notice.excerpt, "")}`;
    case "closed":
      return `terminou a meta de ${month}: ${GOAL_OUTCOME_LABELS[notice.outcome].toLowerCase()}.`;
  }
}

function noticeText(notice: Notice): ReactNode {
  switch (notice.kind) {
    case "reply":
      return (
        <>
          <strong>{notice.actor.name}</strong>{" "}
          {notice.toComment ? "respondeu você: " : "comentou no seu post: "}
          {excerpt(notice.excerpt, "mandou uma imagem.")}
        </>
      );
    case "mention":
      return (
        <>
          <strong>{notice.actor.name}</strong> mencionou você:{" "}
          {excerpt(notice.excerpt, "em um post.")}
        </>
      );
    case "like":
      return (
        <>
          <strong>
            {likersLabel(
              notice.actors.map((actor) => actor.name),
              notice.total
            )}
          </strong>{" "}
          {notice.isVote
            ? notice.total === 1
              ? "votou em"
              : "votaram em"
            : notice.total === 1
              ? "curtiu"
              : "curtiram"}{" "}
          {excerpt(
            notice.excerpt,
            notice.target === "post" ? "o seu post." : "o seu comentário."
          )}
        </>
      );
    case "live":
      return (
        <>
          <strong>
            {notice.status === "live"
              ? "Ao vivo agora."
              : `Live ${formatLiveWhen(notice.startsAt).replace(/^(Hoje|Amanhã)/, (word) => word.toLowerCase())}.`}
          </strong>{" "}
          {notice.title}
        </>
      );
    case "goal":
      return (
        <>
          <strong>{notice.actor.name}</strong> {goalText(notice)}
        </>
      );
    case "goalReminder":
      return (
        <>
          <strong>
            {notice.isClosing
              ? `Como terminou a sua meta de ${monthName(notice.month, new Date())}?`
              : "Falta registrar a semana da sua meta."}
          </strong>{" "}
          {excerpt(notice.excerpt, "")}
        </>
      );
    case "welcome":
      return (
        <>
          <strong>Pauta</strong> carimbou a sua carteirinha. Pode entrar.
        </>
      );
  }
}

function NoticeFace({
  notice,
  avatars,
}: {
  notice: Notice;
  avatars: ReadonlyMap<string, string>;
}) {
  if (notice.kind === "live") {
    return (
      <span className="flex size-11 items-center justify-center rounded-full bg-brand-ink text-white">
        <Eyes
          mood={notice.status === "live" ? "awake" : "idle"}
          className="w-[76%]"
        />
      </span>
    );
  }
  if (notice.kind === "welcome" || notice.kind === "goalReminder") {
    return (
      <span
        className={cn(
          "block size-11 overflow-hidden rounded-full",
          notice.kind === "welcome" ? "bg-brand-tomato" : "bg-brand-yellow"
        )}
      >
        <Mascot
          name={notice.kind === "welcome" ? "pauta" : "prazo"}
          crop="face"
          decorative
          className="w-full"
        />
      </span>
    );
  }
  const actor = notice.kind === "like" ? notice.actors[0] : notice.actor;
  return (
    <MemberAvatar
      author={{
        handle: actor?.handle ?? null,
        displayName: actor?.name ?? null,
        avatarUrl: actor?.avatarMediaId
          ? (avatars.get(actor.avatarMediaId) ?? null)
          : null,
      }}
      fallbackSeed={actor?.id ?? notice.id}
      loving={false}
    />
  );
}

export default async function NoticesPage() {
  const runtime = await getRuntimeContext();
  const { user } = await requireCardholderOrRedirect("/avisos", runtime);
  const loadedAt = new Date().getTime();
  const notices = await listNotices(runtime.db, user.id);
  const avatars = await resolveAvatarUrls(
    runtime,
    notices.flatMap((notice) =>
      notice.kind === "reply" ||
      notice.kind === "mention" ||
      notice.kind === "goal"
        ? [notice.actor.avatarMediaId]
        : notice.kind === "like"
          ? [notice.actors[0]?.avatarMediaId]
          : []
    )
  );

  const groups = [
    { id: "new", title: "Novos", items: notices.filter((n) => n.isNew) },
    { id: "old", title: "Antes", items: notices.filter((n) => !n.isNew) },
  ].filter((group) => group.items.length > 0);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5">
      <PageTitle title="Avisos" />
      <MarkNoticesSeen until={loadedAt} />

      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`notices-${group.id}`}>
          <h2 id={`notices-${group.id}`} className="mb-2 font-extrabold">
            {group.title}
          </h2>
          <ul className="-mx-2 space-y-1.5">
            {group.items.map((notice) => (
              <li key={notice.id}>
                <Link
                  href={noticeHref(notice)}
                  className={cn(
                    "flex gap-3 rounded-2xl p-2.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
                    notice.isNew
                      ? "bg-accent text-accent-foreground hover:bg-secondary-hover"
                      : "hover:bg-muted"
                  )}
                >
                  <span className="shrink-0">
                    <NoticeFace notice={notice} avatars={avatars} />
                  </span>
                  <span className="min-w-0 leading-snug">
                    <span className="block break-words">
                      {noticeText(notice)}
                    </span>
                    <span
                      className={cn(
                        "text-sm",
                        notice.isNew
                          ? "text-accent-foreground"
                          : "text-muted-foreground"
                      )}
                    >
                      <RelativeTime iso={notice.at.toISOString()} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {notices.length === 0 ? (
        <EmptyState
          mascot="pauta"
          title="Nenhum aviso ainda"
          text="Quando alguém responder ou mencionar você, o Pauta avisa."
        />
      ) : null}
    </div>
  );
}
