import { EyesAvatar } from "@/components/brand";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { ClientAuthorSummary } from "@/lib/presentation";
import { cn } from "@/lib/utils";

export interface MemberAvatarProps {
  author: ClientAuthorSummary;
  /** Usado para sortear os olhos quando o Member ainda nao tem `@handle`. */
  fallbackSeed: string;
  /** Reage a uma curtida: os olhos viram coracoes. */
  loving?: boolean;
  className?: string;
}

/** Decorativo: o nome do Member sempre aparece em texto ao lado. */
export function MemberAvatar({
  author,
  fallbackSeed,
  loving = false,
  className,
}: MemberAvatarProps) {
  return (
    <Avatar
      aria-hidden="true"
      className={cn("size-11", loving && "avatar-loving", className)}
    >
      {author.avatarUrl ? <AvatarImage src={author.avatarUrl} alt="" /> : null}
      <AvatarFallback className="bg-transparent">
        <EyesAvatar
          seed={author.handle ?? fallbackSeed}
          mood={loving ? "love" : undefined}
        />
      </AvatarFallback>
    </Avatar>
  );
}
