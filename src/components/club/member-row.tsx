import Link from "@/components/link";
import { PROFILE_NICHE_LABELS } from "@/db/constants";
import type { ClientProfileView } from "@/lib/presentation";
import { MemberAvatar } from "./member-avatar";

export function MemberRow({
  member,
  showHandle = false,
}: {
  member: ClientProfileView;
  showHandle?: boolean;
}) {
  return (
    <Link
      href={`/membros/${member.handle}`}
      className="-mx-2 flex items-center gap-3 rounded-xl p-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <MemberAvatar author={member} fallbackSeed={member.userId} />
      <span className="min-w-0 leading-snug">
        <span className="block truncate font-bold">{member.displayName}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {PROFILE_NICHE_LABELS[member.niche]}
        </span>
        {showHandle ? (
          <span className="block truncate text-sm text-muted-foreground">
            @{member.handle}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
