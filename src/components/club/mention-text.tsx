import Link from "@/components/link";
import { type MentionRef, splitMentions } from "@/lib/mentions";

/** Texto de Post ou Comment com os @ levando ao perfil. */
export function MentionText({
  text,
  mentions,
}: {
  text: string;
  mentions: readonly MentionRef[];
}) {
  return splitMentions(text, mentions).map((segment, index) =>
    segment.kind === "text" ? (
      segment.text
    ) : (
      <Link
        key={index}
        href={`/membros/${segment.handle}`}
        className="pointer-events-auto rounded-sm font-bold text-primary-text outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        {segment.text}
      </Link>
    )
  );
}
