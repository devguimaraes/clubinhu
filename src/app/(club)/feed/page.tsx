import type { Metadata } from "next";
import Link from "@/components/link";
import { ComposeButton } from "@/components/club/compose-button";
import { ComposePrompt } from "@/components/club/compose-prompt";
import { EmptyState } from "@/components/club/empty-state";
import { FeedUpdatesBanner } from "@/components/club/feed-updates-banner";
import { LiveBar } from "@/components/club/live-bar";
import { PostCard } from "@/components/club/post-card";
import { SegmentMenu } from "@/components/club/segment-menu";
import { SortTabs } from "@/components/club/sort-tabs";
import { TopicTabs } from "@/components/club/topic-tabs";
import { Button } from "@/components/ui/button";
import { parseSegment, SEGMENT_LABELS, type Segment } from "@/db/constants";
import { toLiveSummaries } from "@/lib/live-view";
import { serializePostsForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { hrefsBySegment } from "@/lib/segment-hrefs";
import { requireCardholderOrRedirect } from "@/lib/server-guards";
import { type FeedSort, listActiveTopics, listFeedPosts } from "@/modules/community";
import { getCurrentLive } from "@/modules/lives";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Timeline",
};

function readSingleParam(
  raw: string | string[] | undefined
): string | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

const SORTS: readonly { value: FeedSort; label: string }[] = [
  { value: "recent", label: "Mais novos" },
  { value: "commented", label: "Mais comentados" },
];
const COMMENTED_PARAM = "comentados";

function feedHref(options: {
  topicSlug?: string;
  segment?: Segment;
  sort: FeedSort;
  cursor?: string;
}) {
  const params = new URLSearchParams({
    ...(options.topicSlug ? { topico: options.topicSlug } : {}),
    ...(options.segment ? { segmento: options.segment } : {}),
    ...(options.sort === "commented" ? { ordem: COMMENTED_PARAM } : {}),
    ...(options.cursor ? { cursor: options.cursor } : {}),
  }).toString();
  return params ? (`/feed?${params}` as const) : ("/feed" as const);
}

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, runtime] = await Promise.all([
    searchParams,
    getRuntimeContext(),
  ]);
  const session = await requireCardholderOrRedirect("/feed", runtime);

  const selectedTopicSlug = readSingleParam(params.topico);
  const segment = parseSegment(readSingleParam(params.segmento));
  const sort: FeedSort =
    readSingleParam(params.ordem) === COMMENTED_PARAM ? "commented" : "recent";
  const cursor = readSingleParam(params.cursor);

  const [topics, feedPage, currentLive] = await Promise.all([
    listActiveTopics(runtime.db),
    listFeedPosts(
      runtime.db,
      {
        topicSlug: selectedTopicSlug,
        segment,
        sort,
        limit: 20,
        cursor,
      },
      session.user.id
    ),
    getCurrentLive(runtime.db),
  ]);

  const [serializedPosts, [live]] = await Promise.all([
    serializePostsForClient(runtime, feedPage.items),
    toLiveSummaries(runtime, currentLive ? [currentLive] : []),
  ]);
  const selectedTopic = topics.find((topic) => topic.slug === selectedTopicSlug);

  const isEmpty = serializedPosts.length === 0;

  const newestTimestampMs = serializedPosts.reduce((max, post) => {
    const ts = new Date(post.createdAt).getTime();
    return ts > max ? ts : max;
  }, 0);
  const initialSinceMs = newestTimestampMs > 0 ? newestTimestampMs : undefined;

  const nextCursorHref = feedPage.nextCursor
    ? feedHref({
        topicSlug: selectedTopicSlug,
        segment,
        sort,
        cursor: feedPage.nextCursor,
      })
    : null;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
      <div className="-mt-4 md:-mt-6">
        <TopicTabs topics={topics} selectedSlug={selectedTopicSlug} />
      </div>

      <FeedUpdatesBanner
        key={`${selectedTopicSlug ?? "all"}-${segment ?? "all"}-${initialSinceMs ?? 0}`}
        initialSinceMs={initialSinceMs}
        topicSlug={selectedTopicSlug}
        segment={segment}
      />

      <div className="space-y-3 pt-4">
        {selectedTopic ? (
          <div>
            <h1 className="text-2xl font-extrabold">{selectedTopic.name}</h1>
            {selectedTopic.description ? (
              <p className="text-muted-foreground">
                {selectedTopic.description}
              </p>
            ) : null}
          </div>
        ) : (
          <h1 className="sr-only">Timeline</h1>
        )}
        {live ? <LiveBar live={live} className="xl:hidden" /> : null}
        <ComposePrompt />
        {/* Sem post nao ha o que ordenar; o filtro fica se foi ele que esvaziou. */}
        {!isEmpty || segment ? (
          <div className="flex items-center justify-between gap-2">
            <SortTabs
              label="Ordem dos posts"
              tabs={SORTS.map((option) => ({
                href: feedHref({
                  topicSlug: selectedTopicSlug,
                  segment,
                  sort: option.value,
                }),
                label: option.label,
                active: option.value === sort,
              }))}
            />
            <SegmentMenu
              current={segment}
              hrefs={hrefsBySegment((option) =>
                feedHref({ topicSlug: selectedTopicSlug, segment: option, sort })
              )}
            />
          </div>
        ) : null}
      </div>

      {isEmpty && segment ? (
        <EmptyState
          title={`Nada de ${SEGMENT_LABELS[segment]}${selectedTopic ? ` em ${selectedTopic.name}` : ""} ainda`}
          item="coffee"
        >
          <Button variant="secondary" size="lg" asChild>
            <Link href={feedHref({ topicSlug: selectedTopicSlug, sort })}>
              Ver todos os segmentos
            </Link>
          </Button>
        </EmptyState>
      ) : isEmpty && selectedTopic ? (
        <EmptyState
          title={`Ainda não tem post em ${selectedTopic.name}`}
          item="coffee"
        >
          <ComposeButton>Escrever o primeiro post</ComposeButton>
        </EmptyState>
      ) : isEmpty ? (
        <EmptyState
          title="Ainda não tem post aqui"
          item="coffee"
          text="Comece se apresentando: o que você faz, para quem e o que quer trocar."
        >
          <ComposeButton
            starter={{
              topicSlug: "geral",
              text: `Oi, sou ${session.profile.displayName}. Trabalho com `,
            }}
          >
            Me apresentar
          </ComposeButton>
        </EmptyState>
      ) : (
        <div className="border-t">
          {serializedPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              viewerUserId={session.user.id}
              viewerIsAdmin={session.user.role === "admin"}
            />
          ))}
        </div>
      )}

      {nextCursorHref ? (
        <div className="flex justify-center py-6">
          <Button variant="secondary" className="h-11" asChild>
            <Link href={nextCursorHref}>Ver mais posts</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
