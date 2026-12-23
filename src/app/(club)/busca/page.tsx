import type { Metadata } from "next";
import { Search } from "lucide-react";
import { PostCard } from "@/components/club/post-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { serializePostsForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireMemberOrRedirect } from "@/lib/server-guards";
import { listActiveTopics, searchPostsFts } from "@/modules/community";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Busca",
};

function readParam(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value?.trim() ?? "";
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, runtime] = await Promise.all([
    searchParams,
    getRuntimeContext(),
  ]);
  const session = await requireMemberOrRedirect("/busca", runtime);

  const query = readParam(params.q);
  const topicSlug = readParam(params.topico) || undefined;
  const topics = await listActiveTopics(runtime.db);

  const results =
    query.length > 0
      ? await searchPostsFts(
          runtime.db,
          { query, topicSlug, limit: 20, offset: 0 },
          session.user.id
        )
      : [];

  const serializedResults = await serializePostsForClient(runtime, results);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Busca</h1>
        <p className="text-sm text-muted-foreground">
          Encontre publicações por palavras-chave na timeline da comunidade.
        </p>
      </div>

      <form action="/busca" method="get" className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Ex.: roteiro, alcance, cliente..."
            maxLength={200}
            className="pl-9"
          />
        </div>
        <select
          name="topico"
          defaultValue={topicSlug ?? ""}
          aria-label="Filtrar por tópico"
          className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <option value="">Todos os tópicos</option>
          {topics.map((topic) => (
            <option key={topic.id} value={topic.slug}>
              {topic.name}
            </option>
          ))}
        </select>
        <Button type="submit">Buscar</Button>
      </form>

      {query.length === 0 ? (
        <div className="rounded-lg border border-dashed px-6 py-12 text-center">
          <p className="text-sm font-medium">Digite um termo para começar</p>
          <p className="mt-1 text-xs text-muted-foreground">
            A busca indexa o texto das publicações ativas no Clubinhu.
          </p>
        </div>
      ) : serializedResults.length === 0 ? (
        <div className="rounded-lg border border-dashed px-6 py-12 text-center">
          <p className="text-sm font-medium">Nenhum resultado encontrado</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Não encontramos publicações para &ldquo;{query}&rdquo;.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            {serializedResults.length}{" "}
            {serializedResults.length === 1
              ? "resultado encontrado"
              : "resultados encontrados"}
          </p>
          {serializedResults.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              viewerUserId={session.user.id}
              viewerIsAdmin={session.user.role === "admin"}
            />
          ))}
        </div>
      )}
    </div>
  );
}
