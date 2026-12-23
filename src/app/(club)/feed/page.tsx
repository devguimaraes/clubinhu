import type { Metadata } from "next";
import Link from "next/link";
import { FeedUpdatesBanner } from "@/components/club/feed-updates-banner";
import { PostCard } from "@/components/club/post-card";
import { PostComposer } from "@/components/club/post-composer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { serializePostsForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireMemberOrRedirect } from "@/lib/server-guards";
import { listActiveTopics, listFeedPosts } from "@/modules/community";
import { getProfileByUserId } from "@/modules/identity";
import { cn } from "@/lib/utils";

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

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, runtime] = await Promise.all([
    searchParams,
    getRuntimeContext(),
  ]);
  const session = await requireMemberOrRedirect("/feed", runtime);

  const selectedTopicSlug = readSingleParam(params.topico);
  const cursor = readSingleParam(params.cursor);

  const [topics, feedPage, ownProfile] = await Promise.all([
    listActiveTopics(runtime.db),
    listFeedPosts(
      runtime.db,
      {
        topicSlug: selectedTopicSlug,
        limit: 20,
        cursor,
      },
      session.user.id
    ),
    getProfileByUserId(runtime.db, session.user.id),
  ]);

  const serializedPosts = await serializePostsForClient(
    runtime,
    feedPage.items
  );

  const newestTimestampMs = serializedPosts.reduce((max, post) => {
    const ts = new Date(post.createdAt).getTime();
    return ts > max ? ts : max;
  }, 0);
  const initialSinceMs = newestTimestampMs > 0 ? newestTimestampMs : undefined;

  const nextCursorHref = feedPage.nextCursor
    ? `/feed?${new URLSearchParams({
        ...(selectedTopicSlug ? { topico: selectedTopicSlug } : {}),
        cursor: feedPage.nextCursor,
      }).toString()}`
    : null;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Timeline</h1>
          <p className="text-sm text-muted-foreground">
            Trocas, referências e bastidores da comunidade.
          </p>
        </div>

        {!ownProfile ? (
          <Button variant="outline" size="sm" asChild>
            <Link href="/onboarding">Completar perfil</Link>
          </Button>
        ) : null}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <Link href="/feed">
          <Badge
            variant={!selectedTopicSlug ? "default" : "outline"}
            className={cn("h-7 px-3 text-xs")}
          >
            Todos
          </Badge>
        </Link>
        {topics.map((topic) => {
          const active = selectedTopicSlug === topic.slug;
          return (
            <Link
              key={topic.id}
              href={`/feed?topico=${encodeURIComponent(topic.slug)}`}
            >
              <Badge
                variant={active ? "default" : "outline"}
                className="h-7 px-3 text-xs"
              >
                {topic.name}
              </Badge>
            </Link>
          );
        })}
      </div>

      <PostComposer
        topics={topics.map((t) => ({ id: t.id, slug: t.slug, name: t.name }))}
        defaultTopicSlug={selectedTopicSlug}
      />

      <FeedUpdatesBanner
        key={`${selectedTopicSlug ?? "all"}-${initialSinceMs ?? 0}`}
        initialSinceMs={initialSinceMs}
        topicSlug={selectedTopicSlug}
      />

      {serializedPosts.length === 0 ? (
        <div className="rounded-lg border border-dashed px-6 py-12 text-center">
          <p className="text-sm font-medium">
            Nenhuma publicação encontrada por aqui
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {selectedTopicSlug
              ? "Seja o primeiro a iniciar uma conversa neste tópico."
              : "Use o campo acima para publicar a primeira conversa da timeline."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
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
        <div className="flex justify-center pt-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={nextCursorHref}>Carregar publicações anteriores</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
