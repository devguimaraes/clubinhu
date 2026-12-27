import type { LiveSummary } from "@/lib/live-view";
import type { ClientProfileView } from "@/lib/presentation";
import { CardInvite } from "./card-invite";
import { HideWithin } from "./hide-within";
import { LiveBar } from "./live-bar";
import { MemberRow } from "./member-row";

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
      aria-label="Agora no Grupinho"
      className="sticky top-0 hidden h-dvh w-80 shrink-0 space-y-4 overflow-y-auto border-l py-5 pl-5 xl:block"
    >
      {live ? (
        <HideWithin path="/lives">
          <LiveBar live={live} />
        </HideWithin>
      ) : null}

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

      {own ? <CardInvite own={own} /> : null}
    </aside>
  );
}
