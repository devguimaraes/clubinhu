import { Fragment } from "react";
import Link from "@/components/link";
import { splitLinks } from "@/lib/links";
import { type MentionRef, splitMentions } from "@/lib/mentions";

const LINK_CLASS =
  "pointer-events-auto rounded-sm font-bold text-primary-text outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring";

/** Texto de Post ou Comment: enderecos abrem fora e os @ levam ao perfil. */
export function BodyText({
  text,
  mentions,
}: {
  text: string;
  mentions: readonly MentionRef[];
}) {
  // Enderecos primeiro: um @ dentro de um deles nao e mencao.
  return splitLinks(text).map((part, index) =>
    part.kind === "link" ? (
      <a
        key={index}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        className={LINK_CLASS}
      >
        {part.text}
      </a>
    ) : (
      <Fragment key={index}>
        {splitMentions(part.text, mentions).map((segment, position) =>
          segment.kind === "text" ? (
            segment.text
          ) : (
            <Link
              key={position}
              href={`/membros/${segment.handle}`}
              className={LINK_CLASS}
            >
              {segment.text}
            </Link>
          )
        )}
      </Fragment>
    )
  );
}
