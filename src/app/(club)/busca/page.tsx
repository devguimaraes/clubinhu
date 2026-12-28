import type { Metadata } from "next";
import Link from "@/components/link";
import {
  Radio,
  type LucideIcon,
  Search,
  SpellCheck,
  Target,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/club/empty-state";
import { MemberRow } from "@/components/club/member-row";
import { PostCard } from "@/components/club/post-card";
import { SegmentMenu } from "@/components/club/segment-menu";
import {
  TopicIcon,
  topicHref,
  topicTint,
} from "@/components/club/topic-icon";
import { LinkPending } from "@/components/link-pending";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PROFILE_NICHE_LABELS,
  PROFILE_NICHES,
  parseSegment,
  type ProfileNiche,
  type Segment,
} from "@/db/constants";
import {
  serializePostsForClient,
  serializeProfilesForClient,
} from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import {
  readPage,
  readParam,
  type SearchParams,
} from "@/lib/search-params";
import { hrefsBySegment } from "@/lib/segment-hrefs";
import { requireCardholderOrRedirect } from "@/lib/server-guards";
import { cn } from "@/lib/utils";
import { listActiveTopics, searchPostsFts } from "@/modules/community";
import { searchDirectory } from "@/modules/identity";
import { getCurrentRound } from "@/modules/word-game";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Explorar",
};

const PEOPLE_PER_PAGE = 24;
const PEOPLE_PREVIEW = 6;

interface ExploreParams {
  q?: string;
  nicho?: ProfileNiche;
  segmento?: Segment;
  ver?: "pessoas";
  pagina?: number;
}

function exploreHref(params: ExploreParams): string {
  const entries = Object.entries(params).flatMap(([key, value]) =>
    value ? [[key, String(value)]] : []
  );
  const query = new URLSearchParams(entries).toString();
  return query ? `/busca?${query}` : "/busca";
}

function parseNiche(value: string): ProfileNiche | undefined {
  return PROFILE_NICHES.find((niche) => niche === value);
}

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Porta para um lugar que no celular nao tem aba. */
function Doorway({
  href,
  icon: Icon,
  title,
  text,
  className,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  text: string;
  className: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-4 rounded-2xl p-4 outline-none transition-transform focus-visible:ring-[3px] focus-visible:ring-ring active:scale-[0.98] motion-reduce:transition-none",
        className
      )}
    >
      <Icon className="size-7 shrink-0" aria-hidden="true" />
      <span className="leading-snug">
        <span className="block text-lg font-extrabold">{title}</span>
        {text}
      </span>
      <LinkPending />
    </Link>
  );
}

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [params, runtime] = await Promise.all([
    searchParams,
    getRuntimeContext(),
  ]);
  const { user } = await requireCardholderOrRedirect("/busca", runtime);

  const query = readParam(params.q).slice(0, 100);
  const niche = parseNiche(readParam(params.nicho));
  const segment = parseSegment(readParam(params.segmento));
  const onlyPeople =
    readParam(params.ver) === "pessoas" || Boolean(niche ?? segment);
  const page = onlyPeople ? readPage(params.pagina) : 1;
  const peopleLimit = onlyPeople ? PEOPLE_PER_PAGE : PEOPLE_PREVIEW;

  const [allTopics, people, posts, wordRound] = await Promise.all([
    listActiveTopics(runtime.db),
    searchDirectory(runtime.db, {
      query: query || undefined,
      niche,
      segment,
      sort: query || onlyPeople ? "name" : "newest",
      limit: peopleLimit + 1,
      offset: (page - 1) * PEOPLE_PER_PAGE,
      // Na busca por nome a propria pessoa continua valendo.
      excludeUserId: query ? undefined : user.id,
    }),
    query && !onlyPeople
      ? searchPostsFts(runtime.db, { query, limit: 20, offset: 0 }, user.id)
      : [],
    query || onlyPeople ? null : getCurrentRound(runtime.db),
  ]);
  const [members, postViews] = await Promise.all([
    serializeProfilesForClient(runtime, people.slice(0, peopleLimit)),
    serializePostsForClient(runtime, posts),
  ]);

  const topics = allTopics
    .map((topic, index) => ({ ...topic, tint: topicTint(index) }))
    .filter(
      (topic) =>
        !onlyPeople && (!query || fold(topic.name).includes(fold(query)))
    );
  const hasMorePeople = people.length > peopleLimit;
  const isEmpty =
    topics.length === 0 && members.length === 0 && postViews.length === 0;
  const shared: ExploreParams = {
    q: query || undefined,
    ver: onlyPeople ? "pessoas" : undefined,
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-7">
      <div className="space-y-3">
        <h1 className="text-[1.625rem] leading-tight font-extrabold">
          Explorar
        </h1>
        <form action="/busca" method="get" role="search" className="relative">
          {onlyPeople ? (
            <input type="hidden" name="ver" value="pessoas" />
          ) : null}
          {niche ? <input type="hidden" name="nicho" value={niche} /> : null}
          {segment ? (
            <input type="hidden" name="segmento" value={segment} />
          ) : null}
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            key={query}
            type="search"
            name="q"
            aria-label="Buscar"
            defaultValue={query}
            placeholder="Post, pessoa ou tópico"
            maxLength={100}
            enterKeyHint="search"
            className="h-12 rounded-full pr-12 pl-11 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <Link
              href={exploreHref({
                ...shared,
                q: undefined,
                nicho: niche,
                segmento: segment,
              })}
              aria-label="Limpar busca"
              className="absolute top-0.5 right-0.5 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <X className="size-[1.1875rem]" aria-hidden="true" />
            </Link>
          ) : null}
        </form>
      </div>

      {/* No desktop ja estao no menu ao lado. */}
      {!query && !onlyPeople ? (
        <div className="space-y-2.5 md:hidden">
          {wordRound ? (
            <Doorway
              href="/palavrinha"
              icon={SpellCheck}
              title="Palavrinha"
              text="Descubra a palavra em até 6 tentativas."
              className="bg-brand-blue text-brand-ink"
            />
          ) : null}
          <Doorway
            href="/metas"
            icon={Target}
            title="Metas"
            text="Escolha a sua do mês e faça dupla."
            className="bg-brand-yellow text-brand-ink"
          />
          <Doorway
            href="/lives"
            icon={Radio}
            title="Lives"
            text="Veja a próxima e reveja as anteriores."
            className="bg-brand-ink text-white"
          />
        </div>
      ) : null}

      {topics.length > 0 ? (
        <section aria-labelledby="explore-topics" className="space-y-3">
          <h2 id="explore-topics" className="text-lg font-extrabold">
            Tópicos
          </h2>
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {topics.map((topic) => (
              <li key={topic.id}>
                <Link
                  href={topicHref(topic.slug)}
                  className={cn(
                    "flex h-full min-h-24 flex-col justify-between gap-3 rounded-2xl p-3.5 text-brand-ink outline-none transition-transform focus-visible:ring-[3px] focus-visible:ring-ring active:scale-[0.98] motion-reduce:transition-none",
                    topic.tint
                  )}
                >
                  <TopicIcon slug={topic.slug} className="size-6" />
                  <span className="leading-tight font-bold">{topic.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!query || onlyPeople || members.length > 0 ? (
        <section aria-labelledby="explore-people" className="space-y-3">
          <div className="flex min-h-11 items-center justify-between gap-4">
            <h2 id="explore-people" className="text-lg font-extrabold">
              Membros
            </h2>
            {!query || onlyPeople ? (
              <SegmentMenu
                current={segment}
                hrefs={hrefsBySegment((option) =>
                  exploreHref({ ...shared, nicho: niche, segmento: option })
                )}
              />
            ) : null}
          </div>
          {!query || onlyPeople ? (
            <nav
              aria-label="Filtrar por área"
              className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0"
            >
              {[undefined, ...PROFILE_NICHES].map((option) => (
                <Link
                  key={option ?? "all"}
                  href={exploreHref({
                    ...shared,
                    nicho: option,
                    segmento: segment,
                  })}
                  scroll={false}
                  aria-current={option === niche ? "true" : undefined}
                  className="flex h-11 shrink-0 items-center rounded-full border border-input px-4 text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring aria-[current]:border-foreground aria-[current]:bg-foreground aria-[current]:text-background"
                >
                  {option ? PROFILE_NICHE_LABELS[option] : "Todos"}
                </Link>
              ))}
            </nav>
          ) : null}
          {members.length > 0 ? (
            <ul className="grid sm:grid-cols-2 sm:gap-x-6">
              {members.map((member) => (
                <li key={member.userId} className="min-w-0">
                  <MemberRow member={member} showHandle />
                </li>
              ))}
            </ul>
          ) : !isEmpty || !query ? (
            <p className="text-muted-foreground">
              {niche ?? segment
                ? "Ninguém com esse filtro ainda."
                : "Você chegou primeiro."}
            </p>
          ) : null}
          {hasMorePeople ? (
            <Button variant="secondary" className="h-11" asChild>
              <Link
                href={exploreHref({
                  ...shared,
                  nicho: niche,
                  segmento: segment,
                  ver: "pessoas",
                  pagina: onlyPeople ? page + 1 : undefined,
                })}
              >
                {onlyPeople ? "Ver mais membros" : "Ver todos os membros"}
              </Link>
            </Button>
          ) : null}
        </section>
      ) : null}

      {postViews.length > 0 ? (
        <section aria-labelledby="explore-posts">
          <h2
            id="explore-posts"
            className="border-b pb-3 text-lg font-extrabold"
          >
            Posts
          </h2>
          {postViews.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              viewerUserId={user.id}
              viewerIsAdmin={user.role === "admin"}
            />
          ))}
        </section>
      ) : null}

      {isEmpty && query ? (
        <EmptyState
          mascot="pauta"
          mood="searching"
          title={`Nada encontrado para "${query}"`}
          text="Tente uma palavra só ou procure pelos tópicos."
        >
          <Button variant="secondary" size="lg" asChild>
            <Link href="/busca">Ver os tópicos</Link>
          </Button>
        </EmptyState>
      ) : null}
    </div>
  );
}
