import Link from "next/link";
import { PROFILE_NICHE_LABELS } from "@/db/constants";
import type { ClientProfileView } from "@/lib/presentation";
import { MemberAvatar } from "./member-avatar";

export function NewestMembers({
  members,
}: {
  members: readonly ClientProfileView[];
}) {
  if (members.length === 0) {
    return null;
  }

  return (
    <aside
      aria-labelledby="newest-members"
      className="sticky top-0 hidden h-dvh w-72 shrink-0 overflow-y-auto border-l py-6 pl-6 xl:block"
    >
      <h2 id="newest-members" className="text-lg font-extrabold">
        Acabou de chegar
      </h2>
      <ul className="mt-3 space-y-1">
        {members.map((member) => (
          <li key={member.userId}>
            <Link
              href={`/membros/${member.handle}`}
              className="-mx-2 flex items-center gap-3 rounded-xl p-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <MemberAvatar
                author={member}
                fallbackSeed={member.userId}
                className="size-10"
              />
              <span className="min-w-0 leading-snug">
                <span className="block truncate text-sm font-bold">
                  {member.displayName}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {PROFILE_NICHE_LABELS[member.niche]}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
