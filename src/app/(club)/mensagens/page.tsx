import type { Metadata } from "next";
import { EmptyState } from "@/components/club/empty-state";
import { MemberAvatar } from "@/components/club/member-avatar";
import { RefreshOnMessage } from "@/components/club/notices-provider";
import { PageTitle } from "@/components/club/page-title";
import { RelativeTime } from "@/components/club/relative-time";
import Link from "@/components/link";
import { LinkPending } from "@/components/link-pending";
import { ConversationSearch } from "@/components/messages/conversation-search";
import { Button } from "@/components/ui/button";
import { resolveAvatarUrls } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { readPage, type SearchParams } from "@/lib/search-params";
import { requireCardholderOrRedirect } from "@/lib/server-guards";
import { cn } from "@/lib/utils";
import { listConversations } from "@/modules/messages";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mensagens",
};

const PER_PAGE = 30;

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [query, runtime] = await Promise.all([
    searchParams,
    getRuntimeContext(),
  ]);
  const { user } = await requireCardholderOrRedirect("/mensagens", runtime);
  const page = readPage(query.pagina);
  const { items, hasMore } = await listConversations(runtime.db, user.id, {
    limit: PER_PAGE,
    offset: (page - 1) * PER_PAGE,
  });
  const avatars = await resolveAvatarUrls(
    runtime,
    items.map((item) => item.member.avatarMediaId)
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4">
      <PageTitle title="Mensagens" />
      <RefreshOnMessage />
      <ConversationSearch />

      {items.length > 0 ? (
        <ul className="-mx-2 space-y-1">
          {items.map(({ id, member, lastMessage, isUnread }) => (
            <li key={id}>
              <Link
                href={`/mensagens/${member.handle}`}
                className={cn(
                  "flex items-center gap-3 rounded-2xl p-2.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
                  isUnread
                    ? "bg-accent text-accent-foreground hover:bg-secondary-hover"
                    : "hover:bg-muted"
                )}
              >
                <MemberAvatar
                  author={{
                    ...member,
                    avatarUrl: member.avatarMediaId
                      ? (avatars.get(member.avatarMediaId) ?? null)
                      : null,
                  }}
                  fallbackSeed={member.userId}
                />
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block truncate font-bold">
                    {member.displayName}
                    {isUnread ? (
                      <span className="sr-only">, não lida</span>
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      "block truncate",
                      isUnread ? "font-semibold" : "text-muted-foreground"
                    )}
                  >
                    {lastMessage.isOwn ? "Você: " : null}
                    {lastMessage.body}
                  </span>
                </span>
                <span
                  className={cn(
                    "shrink-0 text-sm",
                    !isUnread && "text-muted-foreground"
                  )}
                >
                  <RelativeTime iso={lastMessage.at.toISOString()} />
                </span>
                <LinkPending />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          mascot="pauta"
          item="envelope"
          title="Nenhuma conversa ainda."
          text="Procure alguém pelo nome e mande a primeira mensagem."
        />
      )}

      {hasMore ? (
        <div className="flex justify-center py-4">
          <Button variant="secondary" className="h-11" asChild>
            <Link href={`/mensagens?pagina=${page + 1}`}>
              Ver mais conversas
            </Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
