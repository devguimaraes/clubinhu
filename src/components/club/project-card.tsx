"use client";

import Image from "next/image";
import { useState } from "react";
import Link from "@/components/link";
import { LinkPending } from "@/components/link-pending";
import type { ClientPostView } from "@/lib/presentation";
import { cn } from "@/lib/utils";
import { useJustPublished } from "./compose-provider";
import { LikeButton, VoteCount } from "./like-button";
import { MemberAvatar } from "./member-avatar";
import { topicTint } from "./topic-icon";
import { useLike } from "./use-like";

/** Cor fixa por projeto, para a capa sem imagem nao mudar entre visitas. */
function tintOf(id: string): string {
  let sum = 0;
  for (const char of id) {
    sum += char.charCodeAt(0);
  }
  return topicTint(sum);
}

function ProjectCover({ post }: { post: ClientPostView }) {
  const [failed, setFailed] = useState(false);
  const source = post.media[0]?.url ?? post.linkPreview?.imageUrl;
  const imageUrl = failed ? null : source;

  return (
    <div
      className={cn(
        "relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted",
        // Em uma coluna, a capa so de texto nao precisa de tanta altura.
        !imageUrl && "max-sm:aspect-[16/9]"
      )}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt=""
          fill
          unoptimized
          sizes="(min-width: 40rem) 330px, 100vw"
          onError={() => setFailed(true)}
          className="object-cover"
        />
      ) : (
        <p
          className={cn(
            "flex h-full items-end p-5 font-heading text-xl leading-tight font-bold text-brand-ink",
            tintOf(post.id)
          )}
        >
          <span className="line-clamp-5 wrap-anywhere">{post.body}</span>
        </p>
      )}
    </div>
  );
}

function ProjectCard({
  post,
  viewerUserId,
  showAuthor,
}: {
  post: ClientPostView;
  viewerUserId: string;
  showAuthor: boolean;
}) {
  const isLanding = useJustPublished(post.id);
  const like = useLike({
    targetType: "post",
    targetId: post.id,
    initialLiked: post.likedByViewer,
    initialCount: post.likeCount,
  });
  const title = post.project?.title ?? "";

  return (
    <article
      className={cn(
        "relative flex h-full flex-col gap-3",
        isLanding && "post-landed"
      )}
    >
      <ProjectCover post={post} />
      {/* O link do nome cobre o card todo; so o voto fica por cima. */}
      <div className="flex items-start justify-between gap-2.5">
        <h2 className="line-clamp-2 min-w-0 text-lg leading-tight font-extrabold wrap-anywhere">
          <Link
            href={`/posts/${post.id}`}
            className="outline-none after:absolute after:-inset-2 after:rounded-3xl focus-visible:after:ring-[3px] focus-visible:after:ring-ring"
          >
            {title}
            <LinkPending />
          </Link>
        </h2>
        {post.project?.inProgress ? (
          <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">
            Em andamento
          </span>
        ) : null}
      </div>
      <div className="mt-auto flex items-center gap-2">
        {showAuthor ? (
          <p className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted-foreground">
            <MemberAvatar
              author={post.author}
              fallbackSeed={post.authorId}
              loving={like.bursting}
              className="size-7"
            />
            <span className="truncate">
              {post.author.displayName ?? "Membro"}
            </span>
          </p>
        ) : null}
        {post.authorId === viewerUserId ? (
          <VoteCount count={like.count} />
        ) : (
          <div className="relative z-10">
            <LikeButton like={like} targetLabel={title} vote="text" />
          </div>
        )}
      </div>
      {like.errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {like.errorMessage}
        </p>
      ) : null}
    </article>
  );
}

export function ProjectGrid({
  posts,
  viewerUserId,
  showAuthor = true,
}: {
  posts: readonly ClientPostView[];
  viewerUserId: string;
  /** No perfil, todos os projetos sao da mesma pessoa. */
  showAuthor?: boolean;
}) {
  return (
    <ul className="grid gap-x-5 gap-y-9 sm:grid-cols-2">
      {posts.map((post) => (
        <li key={post.id} className="min-w-0">
          <ProjectCard
            post={post}
            viewerUserId={viewerUserId}
            showAuthor={showAuthor}
          />
        </li>
      ))}
    </ul>
  );
}
