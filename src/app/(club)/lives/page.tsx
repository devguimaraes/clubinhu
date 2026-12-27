import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/link";
import { Eyes, Mascot } from "@/components/brand";
import { EmptyState } from "@/components/club/empty-state";
import { PageTitle } from "@/components/club/page-title";
import { ReminderButton } from "@/components/lives/reminder-button";
import { Button } from "@/components/ui/button";
import { formatLiveDate, toLiveSummaries } from "@/lib/live-view";
import { getRuntimeContext } from "@/lib/runtime";
import { requireCardholderOrRedirect } from "@/lib/server-guards";
import {
  getCurrentLive,
  getMissedLive,
  hasLiveReminder,
  listReplays,
} from "@/modules/lives";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lives",
};

export default async function LivesPage() {
  const runtime = await getRuntimeContext();
  const { user } = await requireCardholderOrRedirect("/lives", runtime);
  const [current, replays] = await Promise.all([
    getCurrentLive(runtime.db),
    listReplays(runtime.db),
  ]);
  const [[live], reminded, missed] = await Promise.all([
    toLiveSummaries(runtime, current ? [current] : []),
    current ? hasLiveReminder(runtime.db, user.id, current.id) : false,
    current ? null : getMissedLive(runtime.db),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5">
      <PageTitle title="Lives" />

      {live ? (
        <article className="overflow-hidden rounded-3xl bg-brand-tomato text-white">
          <div className="relative flex h-52 items-end justify-center bg-brand-sky sm:h-72">
            {live.photoUrl ? (
              <Image
                src={live.photoUrl}
                alt={live.guestName}
                fill
                unoptimized
                sizes="(min-width: 672px) 672px, 100vw"
                className="object-cover"
              />
            ) : (
              <Mascot
                item="microphone"
                mood={live.status === "live" ? "awake" : "happy"}
                decorative
                className="w-44 translate-y-3 sm:w-60"
              />
            )}
          </div>
          <div className="relative p-5 sm:p-7">
            {live.photoUrl ? (
              <Mascot
                item="microphone"
                mood="happy"
                decorative
                className="absolute -top-24 right-2 w-28"
              />
            ) : null}
            <p className="font-semibold">
              {live.status === "live"
                ? "Ao vivo agora"
                : live.isLate
                  ? `Marcada para ${live.when}. Ainda não começou.`
                  : live.when.replace(/^./, (letter) => letter.toUpperCase())}
            </p>
            <h2 className="mt-1.5 text-[2.125rem] leading-none font-extrabold text-balance break-words sm:text-5xl">
              {live.title}
            </h2>
            <p className="mt-3">
              {live.guestName}
              {live.guestRole ? `, ${live.guestRole}` : null}
            </p>
            <div className="mt-5 empty:hidden">
              {live.status === "live" ? (
                <Button
                  size="lg"
                  className="bg-brand-ink text-white hover:bg-brand-ink/85 focus-visible:ring-white"
                  asChild
                >
                  <Link href={`/lives/${live.id}`}>Entrar na sala</Link>
                </Button>
              ) : runtime.canEmailMembers ? (
                <ReminderButton liveId={live.id} initialReminded={reminded} />
              ) : (
                <p>Quando a sala abrir, ela aparece aqui e nos avisos.</p>
              )}
            </div>
          </div>
        </article>
      ) : (
        <EmptyState
          mascot="pauta"
          mood="asleep"
          item="microphone"
          title={missed ? missed.title : "Nenhuma live marcada"}
          text={
            missed
              ? "Esta live não aconteceu no horário. A nova data aparece aqui."
              : "Quando tiver uma, ela aparece aqui e nos avisos."
          }
        />
      )}

      {replays.length > 0 ? (
        <section aria-labelledby="replays">
          <h2 id="replays" className="mb-2 text-lg font-extrabold">
            Para ver de novo
          </h2>
          <ul>
            {replays.map((replay) => (
              <li key={replay.id}>
                <Link
                  href={`/lives/${replay.id}`}
                  className="-mx-2 flex items-center gap-3.5 rounded-2xl p-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
                >
                  <span className="flex h-18 w-26 shrink-0 items-center justify-center rounded-xl bg-brand-ink text-white">
                    <Eyes mood="asleep" className="w-14" />
                  </span>
                  <span className="min-w-0 leading-snug">
                    <span className="line-clamp-2 font-bold">
                      {replay.title}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {replay.guestName}, {formatLiveDate(replay.startsAt)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
