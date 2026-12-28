import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { ExternalLink, Share2 } from "lucide-react";
import {
  cardColorOf,
  CardStage,
  MemberCard,
  MemberCardBack,
  TiltCard,
} from "@/components/brand";
import { ComposeButton } from "@/components/club/compose-button";
import { EmptyState } from "@/components/club/empty-state";
import { MemberActions } from "@/components/club/member-actions";
import { MemberAvatar } from "@/components/club/member-avatar";
import { PageTitle } from "@/components/club/page-title";
import { PostCard } from "@/components/club/post-card";
import { ProfileSettings } from "@/components/club/profile-settings";
import { ProjectGrid } from "@/components/club/project-card";
import { UnderlineTabs } from "@/components/club/underline-tabs";
import { ShareButton } from "@/components/share/share-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { PROFILE_NICHE_LABELS, SEGMENT_LABELS } from "@/db/constants";
import { isSafeHttpUrl } from "@/lib/links";
import {
  formatMonthYear,
  formatShortDate,
  serializePostsForClient,
  serializeProfilesForClient,
} from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import {
  readPage,
  readParam,
  type SearchParams,
} from "@/lib/search-params";
import { requireCardholderOrRedirect } from "@/lib/server-guards";
import { cn } from "@/lib/utils";
import {
  hasProjects,
  listPostsByAuthor,
  listProjects,
  listSavedPosts,
} from "@/modules/community";
import { getProfileByHandle } from "@/modules/identity";
import { hasBlockedMember } from "@/modules/messages";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Perfil",
};

const POSTS_PER_PAGE = 20;
const listFormat = new Intl.ListFormat("pt-BR");
const SAVED_TAB = "salvos";
const PROJECTS_TAB = "projetos";

export default async function MemberProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: SearchParams;
}) {
  const [{ handle }, query, runtime] = await Promise.all([
    params,
    searchParams,
    getRuntimeContext(),
  ]);
  const { user } = await requireCardholderOrRedirect(
    `/membros/${encodeURIComponent(handle)}`,
    runtime
  );

  const profile = await getProfileByHandle(runtime.db, handle);
  if (!profile) {
    notFound();
  }

  const isOwn = user.id === profile.userId;
  const tab = readParam(query.aba);
  const showSaved = isOwn && tab === SAVED_TAB;
  const showProjects = tab === PROJECTS_TAB;
  const page = readPage(query.pagina);
  const paging = {
    limit: POSTS_PER_PAGE,
    offset: (page - 1) * POSTS_PER_PAGE,
  };

  const [[member], withProjects, blockedByMe, list] = await Promise.all([
    serializeProfilesForClient(runtime, [profile]),
    hasProjects(runtime.db, profile.userId),
    isOwn ? false : hasBlockedMember(runtime.db, user.id, profile.userId),
    showSaved
      ? listSavedPosts(runtime.db, user.id, paging)
      : showProjects
        ? listProjects(runtime.db, user.id, {
            ...paging,
            authorId: profile.userId,
          })
        : listPostsByAuthor(runtime.db, profile.userId, user.id, paging),
  ]);
  if (!member) {
    notFound();
  }
  const posts = await serializePostsForClient(runtime, list.items);

  const baseHref = `/membros/${member.handle}`;
  const links = [
    { label: "Instagram", url: member.instagramUrl },
    { label: "TikTok", url: member.tiktokUrl },
    { label: "YouTube", url: member.youtubeUrl },
    { label: "LinkedIn", url: member.linkedinUrl },
    { label: "Site", url: member.websiteUrl },
  ].filter((entry): entry is { label: string; url: string } =>
    isSafeHttpUrl(entry.url)
  );
  const nextParams = new URLSearchParams({
    ...(showSaved || showProjects ? { aba: tab } : {}),
    pagina: String(page + 1),
  });

  const card = {
    name: member.displayName,
    handle: member.handle,
    niche: PROFILE_NICHE_LABELS[member.niche],
    since: formatMonthYear(member.createdAt),
  };

  const about = (
    <>
      {member.bio ? (
        <p className="break-words whitespace-pre-wrap">{member.bio}</p>
      ) : null}
      {member.segments.length > 0 ? (
        <p>
          Atende{" "}
          <strong>
            {listFormat.format(
              member.segments.map((segment) => SEGMENT_LABELS[segment])
            )}
          </strong>
        </p>
      ) : null}
      {links.length > 0 ? (
        <ul className="flex flex-wrap gap-x-5 text-sm">
          {links.map((item) => (
            <li key={item.label}>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="flex min-h-11 items-center gap-1.5 rounded-sm font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                {item.label}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5">
      {isOwn ? (
        <>
          <PageTitle
            title="Você"
            actions={
              <div className="flex">
                <div className="md:hidden">
                  <ThemeToggle />
                </div>
                <ProfileSettings isAdmin={user.role === "admin"} />
              </div>
            }
          />
          <CardStage
            color={cardColorOf(member.handle)}
            className="px-6 pt-8 pb-9"
          >
            <TiltCard
              className="max-w-60"
              back={<MemberCardBack color={cardColorOf(member.handle)} />}
            >
              <MemberCard
                {...card}
                photoUrl={member.avatarUrl ?? undefined}
                alive
              />
            </TiltCard>
          </CardStage>
          <div className="flex gap-2">
            <ShareButton
              subject={{ kind: "member", ...card }}
              className={cn(buttonVariants({ size: "lg" }), "flex-1 px-4")}
            >
              <Share2 className="size-[1.125rem]" aria-hidden="true" />
              Compartilhar carteirinha
            </ShareButton>
            <Button variant="outline" size="lg" asChild>
              <Link href="/conta/perfil">Editar</Link>
            </Button>
          </div>
          {about}
        </>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <MemberAvatar
              author={member}
              fallbackSeed={member.userId}
              className="size-20"
            />
            <div className="min-w-0">
              <h1 className="text-2xl leading-tight font-extrabold break-words">
                {member.displayName}
              </h1>
              <p className="text-muted-foreground">
                {PROFILE_NICHE_LABELS[member.niche]}
              </p>
              <p className="text-sm wrap-anywhere text-muted-foreground">
                @{member.handle}
              </p>
              <p className="text-sm text-muted-foreground">
                No Grupinho desde {formatShortDate(member.createdAt)}
              </p>
            </div>
          </div>
          {about}
          <MemberActions
            memberId={member.userId}
            handle={member.handle}
            name={member.displayName}
            blockedByMe={blockedByMe}
          />
        </>
      )}

      <div className="flex flex-1 flex-col">
        {isOwn || withProjects ? (
          <UnderlineTabs
            label={isOwn ? "Seus posts" : "Posts"}
            tabs={[
              {
                href: baseHref,
                label: "Posts",
                active: !showSaved && !showProjects,
              },
              ...(withProjects
                ? [
                    {
                      href: `${baseHref}?aba=${PROJECTS_TAB}`,
                      label: "Projetos",
                      active: showProjects,
                    },
                  ]
                : []),
              ...(isOwn
                ? [
                    {
                      href: `${baseHref}?aba=${SAVED_TAB}`,
                      label: "Salvos",
                      active: showSaved,
                    },
                  ]
                : []),
            ]}
          />
        ) : (
          <h2 className="border-b pb-3 text-lg font-extrabold">Posts</h2>
        )}

        {showProjects ? (
          <div className="pt-5">
            <ProjectGrid
              posts={posts}
              viewerUserId={user.id}
              showAuthor={false}
            />
          </div>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              viewerUserId={user.id}
              viewerIsAdmin={user.role === "admin"}
            />
          ))
        )}

        {posts.length > 0 ? null : showSaved ? (
          <EmptyState
            mascot="pauta"
            title="Nenhum post salvo"
            text="Salve um post e ele fica aqui. Só você vê."
          />
        ) : showProjects ? (
          <p className="py-10 text-center text-muted-foreground">
            Nenhum projeto publicado.
          </p>
        ) : isOwn ? (
          <EmptyState
            title="Você ainda não postou"
            text="Pode começar pelo que deu errado hoje."
            item="coffee"
          >
            <ComposeButton>Escrever o primeiro post</ComposeButton>
          </EmptyState>
        ) : (
          <p className="py-10 text-center text-muted-foreground">
            Ainda não postou nada.
          </p>
        )}

        {list.hasMore ? (
          <div className="flex justify-center py-6">
            <Button variant="secondary" className="h-11" asChild>
              <Link href={`${baseHref}?${nextParams.toString()}`}>
                {showProjects ? "Ver mais projetos" : "Ver mais posts"}
              </Link>
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
