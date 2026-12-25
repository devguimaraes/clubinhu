import Link from "@/components/link";
import { Mascot } from "@/components/brand";
import { ShareButton } from "@/components/share/share-button";
import type { LiveSummary } from "@/lib/live-view";
import type { ClientProfileView } from "@/lib/presentation";
import { LiveBar } from "./live-bar";
import { MemberRow } from "./member-row";

const INK_PILL =
  "relative z-10 inline-flex h-11 items-center rounded-lg bg-brand-ink px-4 text-sm font-semibold text-white outline-none hover:bg-brand-ink/85 focus-visible:ring-[3px] focus-visible:ring-ring";

/** Coluna da direita, a partir de `xl`. */
export function ClubRail({
  live,
  newest,
  own,
}: {
  live: LiveSummary | null;
  newest: readonly ClientProfileView[];
  own: { name: string; handle: string } | null;
}) {
  return (
    <aside
      aria-label="Agora no grupinho"
      className="sticky top-0 hidden h-dvh w-80 shrink-0 space-y-4 overflow-y-auto border-l py-5 pl-5 xl:block"
    >
      {live ? <LiveBar live={live} /> : null}

      {newest.length > 0 ? (
        <section
          aria-labelledby="newest-members"
          className="rounded-2xl border px-4 pt-4 pb-2"
        >
          <h2 id="newest-members" className="text-[1.0625rem] font-extrabold">
            Acabou de chegar
          </h2>
          <ul className="mt-1">
            {newest.map((member) => (
              <li key={member.userId}>
                <MemberRow member={member} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col items-start gap-3 overflow-hidden rounded-2xl bg-brand-yellow px-4 pt-4 text-brand-ink">
        <h2 className="text-xl leading-tight font-extrabold">
          {own
            ? "Mostra que você é do grupinho."
            : "Falta carimbar a sua carteirinha."}
        </h2>
        {own ? (
          <ShareButton subject={{ kind: "member", ...own }} className={INK_PILL}>
            Compartilhar carteirinha
          </ShareButton>
        ) : (
          <Link href="/onboarding" className={INK_PILL}>
            Fazer a minha
          </Link>
        )}
        <Mascot crop="peek" decorative className="mx-auto w-36" />
      </section>
    </aside>
  );
}
