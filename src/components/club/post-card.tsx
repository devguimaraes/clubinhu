"use client";

import Image from "next/image";
import Link from "@/components/link";
import { LinkPending } from "@/components/link-pending";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Bookmark,
  Ellipsis,
  ExternalLink,
  Flag,
  Link as LinkIcon,
  MessageCircle,
  Pencil,
  Pin,
  Share,
  Trash2,
} from "lucide-react";
import {
  deletePostAction,
  setPostSavedAction,
  togglePostPinAction,
  updatePostAction,
} from "@/app/(club)/actions";
import { Eyes } from "@/components/brand";
import { ShareButton } from "@/components/share/share-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { PROFILE_NICHE_LABELS, SEGMENT_LABELS } from "@/db/constants";
import { hasLink } from "@/lib/links";
import { softScroll } from "@/lib/motion";
import type { ClientPostView } from "@/lib/presentation";
import { cn } from "@/lib/utils";
import { BodyText } from "./body-text";
import { useJustPublished } from "./compose-provider";
import { ConfirmDialog } from "./confirm-dialog";
import { LikeButton, pillClasses, VoteCount } from "./like-button";
import { MemberAvatar } from "./member-avatar";
import { MentionTextarea } from "./mention-textarea";
import { ProjectForm } from "./project-form";
import { RelativeTime } from "./relative-time";
import { ReportInline } from "./report-inline";
import { useToast } from "./toast";
import { useLike } from "./use-like";

const DOUBLE_TAP_MS = 320;

export interface PostCardProps {
  post: ClientPostView;
  viewerUserId: string;
  viewerIsAdmin: boolean;
  isDetailView?: boolean;
}

function getSafeHref(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

export function PostCard({
  post,
  viewerUserId,
  viewerIsAdmin,
  isDetailView = false,
}: PostCardProps) {
  const router = useRouter();
  const showToast = useToast();
  const articleRef = useRef<HTMLElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const isLanding = useJustPublished(post.id);
  const lastTapRef = useRef(0);
  const like = useLike({
    targetType: "post",
    targetId: post.id,
    initialLiked: post.likedByViewer,
    initialCount: post.likeCount,
  });

  // Com post fixado no topo, o novo pode nascer fora da tela.
  useEffect(() => {
    if (isLanding) {
      articleRef.current?.scrollIntoView({
        block: "center",
        behavior: softScroll(),
      });
    }
  }, [isLanding]);

  const [loveOverlayKey, setLoveOverlayKey] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [editBody, setEditBody] = useState(post.body);
  const [showReport, setShowReport] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [failedPreview, setFailedPreview] = useState<string | null>(null);
  const [saved, setSaved] = useState(post.savedByViewer);
  const [savePopping, setSavePopping] = useState(false);
  const savePendingRef = useRef(false);

  const isOwn = post.authorId === viewerUserId;
  const { project } = post;
  // No proprio projeto nao se vota.
  const canLike = !(project && isOwn);
  // Estavel entre renders: a folha recalcula os cards quando ele muda.
  const shareSubject = useMemo(
    () => ({ kind: "post" as const, post, isOwn }),
    [post, isOwn]
  );
  const canDelete = isOwn || viewerIsAdmin;
  const authorLabel = post.author.displayName ?? "Membro";
  const postHref = `/posts/${post.id}`;
  const projectHref = getSafeHref(project?.url);
  // O resumo do projeto e cortado em quatro linhas: sem as vazias entre
  // paragrafos, o corte nunca cai em uma linha so com reticencias.
  const preview = project ? post.body.replace(/\n\s*\n/g, "\n") : post.body;
  const safePreviewHref = getSafeHref(post.linkPreview?.url);
  const previewImage = post.linkPreview?.imageUrl ?? null;
  const errorMessage = actionError ?? like.errorMessage;

  /** Devolve `true` quando a acao deu certo. */
  async function run(
    action: () => Promise<{ ok: boolean; error?: string }>,
    fallback: string
  ): Promise<boolean> {
    setActionError(null);
    setIsPending(true);
    try {
      const result = await action();
      if (!result.ok) {
        setActionError(result.error ?? fallback);
      }
      return result.ok;
    } catch {
      setActionError(fallback);
      return false;
    } finally {
      setIsPending(false);
    }
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await run(
      () => updatePostAction({ postId: post.id, body: editBody.trim() }),
      "Não foi possível salvar a edição."
    );
    if (saved) {
      setIsEditing(false);
      router.refresh();
    }
  }

  async function handleDelete() {
    const deleted = await run(
      () => deletePostAction({ postId: post.id }),
      "Não foi possível apagar."
    );
    if (deleted) {
      showToast(project ? "Projeto apagado." : "Post apagado.", "idle");
      if (isDetailView) {
        router.push(project ? "/vitrine" : "/feed");
      } else {
        router.refresh();
      }
    }
  }

  async function handleTogglePin() {
    const updated = await run(
      () =>
        togglePostPinAction({
          postId: post.id,
          pinned: post.pinnedAt === null,
        }),
      "Não foi possível mudar a fixação."
    );
    if (updated) {
      router.refresh();
    }
  }

  // Otimista, como a curtida.
  async function handleToggleSaved() {
    if (savePendingRef.current) {
      return;
    }
    savePendingRef.current = true;
    const next = !saved;
    setSaved(next);
    setSavePopping(next);
    const updated = await run(
      () => setPostSavedAction({ postId: post.id, saved: next }),
      "Não foi possível salvar agora."
    );
    savePendingRef.current = false;
    if (updated) {
      showToast(next ? "Salvo no seu perfil." : "Saiu dos seus salvos.");
    } else {
      setSaved(!next);
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(
        new URL(`/p/${post.id}`, window.location.origin).toString()
      );
      showToast("Link copiado.");
    } catch {
      setActionError("O navegador não deixou copiar o link.");
    }
  }

  // Dois toques na imagem so curtem, nunca descurtem.
  function handleMediaTap() {
    if (!canLike) {
      return;
    }
    const now = Date.now();
    if (now - lastTapRef.current > DOUBLE_TAP_MS) {
      lastTapRef.current = now;
      return;
    }
    lastTapRef.current = 0;
    setLoveOverlayKey((key) => key + 1);
    if (!like.liked) {
      void like.toggle();
    }
  }

  return (
    <article
      ref={articleRef}
      aria-label={`Post de ${authorLabel}`}
      className={cn(
        "post-row flex gap-3 border-b py-4",
        isLanding && "post-landed"
      )}
    >
      <MemberAvatar
        author={post.author}
        fallbackSeed={post.authorId}
        loving={like.bursting}
      />

      <div className="min-w-0 flex-1">
        <header className="flex items-start gap-1">
          <div className="min-w-0 flex-1 leading-snug">
            <p className="flex items-center gap-2 text-[0.9375rem] font-bold">
              {post.author.handle ? (
                <Link
                  href={`/membros/${post.author.handle}`}
                  className={cn(
                    "truncate rounded-sm leading-6 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring",
                    // Em tela estreita quem encolhe e a area, nao o nome.
                    !post.pinnedAt && "max-w-full shrink-0"
                  )}
                >
                  {authorLabel}
                </Link>
              ) : (
                <span className="truncate">{authorLabel}</span>
              )}
              {post.author.niche ? (
                <span className="min-w-0 truncate text-sm font-normal text-muted-foreground">
                  {PROFILE_NICHE_LABELS[post.author.niche]}
                </span>
              ) : null}
              {post.pinnedAt ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">
                  <Pin className="size-3" aria-hidden="true" />
                  Fixado
                </span>
              ) : null}
            </p>
            <p className="text-sm text-muted-foreground">
              <RelativeTime iso={post.createdAt} />{" "}
              {project ? "na" : "em"}{" "}
              <Link
                href={
                  project
                    ? "/vitrine"
                    : `/feed?topico=${encodeURIComponent(post.topic.slug)}`
                }
                className="rounded-sm font-semibold text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                {project ? "Vitrine" : post.topic.name}
              </Link>
              {post.segment ? (
                <>
                  {" "}
                  {project ? "e em" : "e"}{" "}
                  <Link
                    href={`${project ? "/vitrine" : "/feed"}?segmento=${post.segment}`}
                    className="rounded-sm font-semibold text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
                  >
                    {SEGMENT_LABELS[post.segment]}
                  </Link>
                </>
              ) : null}
              {post.editedAt ? ", editado" : null}
            </p>
          </div>

          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              ref={menuTriggerRef}
              aria-label={`Mais opções do post de ${authorLabel}`}
              disabled={isPending}
              className="-mt-2 -mr-2.5 flex size-11 shrink-0 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <Ellipsis className="size-5" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem
                className="md:hidden"
                onSelect={() => void handleToggleSaved()}
              >
                <Bookmark
                  className={cn(saved && "fill-current")}
                  aria-hidden="true"
                />
                {saved ? "Tirar dos salvos" : "Salvar"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void handleCopyLink()}>
                <LinkIcon aria-hidden="true" />
                Copiar link
              </DropdownMenuItem>
              {viewerIsAdmin ? (
                <DropdownMenuItem onSelect={() => void handleTogglePin()}>
                  <Pin aria-hidden="true" />
                  {post.pinnedAt ? "Desafixar" : "Fixar no topo"}
                </DropdownMenuItem>
              ) : null}
              {isOwn ? (
                <DropdownMenuItem
                  onSelect={() => {
                    setEditBody(post.body);
                    setIsEditing(true);
                  }}
                >
                  <Pencil aria-hidden="true" />
                  Editar
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={() => setShowReport(true)}>
                  <Flag aria-hidden="true" />
                  Denunciar
                </DropdownMenuItem>
              )}
              {canDelete ? (
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setConfirmDelete(true)}
                >
                  <Trash2 aria-hidden="true" />
                  Apagar
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {errorMessage ? (
          <Alert variant="destructive" className="mt-2">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {project ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {isDetailView ? (
              <h1 className="text-3xl leading-tight font-extrabold wrap-anywhere">
                {project.title}
              </h1>
            ) : (
              <Link
                href={postHref}
                className="rounded-sm font-heading text-xl leading-tight font-extrabold wrap-anywhere outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                {project.title}
                <LinkPending />
              </Link>
            )}
            {project.inProgress ? (
              <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">
                Em andamento
              </span>
            ) : null}
          </div>
        ) : null}

        {isEditing && !project ? (
          <form onSubmit={handleSaveEdit} className="mt-2 space-y-2">
            <MentionTextarea
              aria-label="Editar post"
              value={editBody}
              onValueChange={setEditBody}
              maxLength={5000}
              rows={4}
              required={post.media.length === 0}
              className="md:text-base"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                className="h-11"
                onClick={() => setIsEditing(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" className="h-11" loading={isPending}>
                Salvar
              </Button>
            </div>
          </form>
        ) : post.body ? (
          isDetailView ? (
            <p className="mt-2 text-lg leading-relaxed break-words whitespace-pre-wrap">
              <BodyText text={post.body} mentions={post.mentions} />
            </p>
          ) : post.mentions.length > 0 || hasLink(post.body) ? (
            // Link nao pode ficar dentro de link: o do post vai por baixo.
            <div className="relative mt-1.5">
              <Link
                href={postHref}
                aria-label={`Abrir post de ${authorLabel}`}
                className="absolute inset-0 rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                <LinkPending />
              </Link>
              <p
                className={cn(
                  "pointer-events-none relative leading-normal break-words whitespace-pre-wrap",
                  project && "line-clamp-4"
                )}
              >
                <BodyText text={preview} mentions={post.mentions} />
              </p>
            </div>
          ) : (
            <Link
              href={postHref}
              className={cn(
                "mt-1.5 block rounded-sm leading-normal break-words whitespace-pre-wrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
                project && "line-clamp-4"
              )}
            >
              {preview}
              <LinkPending />
            </Link>
          )
        ) : null}

        {post.media.length > 0 ? (
          <div
            onClick={handleMediaTap}
            className={cn(
              "relative mt-2.5 grid touch-manipulation gap-2 select-none",
              post.media.length > 1 && "grid-cols-2",
              // Com tres, a primeira ocupa a linha e nao sobra buraco.
              post.media.length === 3 && "[&>img:first-child]:col-span-2"
            )}
          >
            {post.media.map((item) => (
              <Image
                key={item.id}
                src={item.url}
                alt={item.source === "giphy" ? "GIF anexado" : "Imagem anexada"}
                width={item.width ?? 800}
                height={item.height ?? 600}
                unoptimized
                draggable={false}
                className="max-h-[32rem] w-full rounded-xl bg-muted object-cover"
              />
            ))}
            {loveOverlayKey > 0 ? (
              <span
                key={loveOverlayKey}
                aria-hidden="true"
                className="love-overlay pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <Eyes mood="love" className="w-40 text-brand-ink" />
              </span>
            ) : null}
          </div>
        ) : null}

        {safePreviewHref && post.linkPreview ? (
          <a
            href={safePreviewHref}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="mt-2.5 flex flex-col overflow-hidden rounded-xl border transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring sm:flex-row"
          >
            {previewImage && previewImage !== failedPreview ? (
              <span className="relative aspect-video w-full shrink-0 bg-muted sm:aspect-auto sm:w-40">
                <Image
                  src={previewImage}
                  alt=""
                  fill
                  onError={() => setFailedPreview(previewImage)}
                  unoptimized
                  sizes="160px"
                  className="object-cover"
                />
              </span>
            ) : null}
            <span className="min-w-0 flex-1 space-y-1 p-3">
              <span className="line-clamp-2 text-sm font-bold">
                {post.linkPreview.title ?? safePreviewHref}
              </span>
              {post.linkPreview.description ? (
                <span className="line-clamp-2 text-sm text-muted-foreground">
                  {post.linkPreview.description}
                </span>
              ) : null}
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ExternalLink className="size-3" aria-hidden="true" />
                {post.linkPreview.siteName ?? new URL(safePreviewHref).hostname}
              </span>
            </span>
          </a>
        ) : null}

        {projectHref && !safePreviewHref ? (
          <a
            href={projectHref}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            {new URL(projectHref).hostname.replace(/^www\./, "")}
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        ) : null}

        <div className="mt-2.5 flex items-center gap-1.5">
          {canLike ? (
            <LikeButton
              like={like}
              targetLabel={project?.title ?? `post de ${authorLabel}`}
              vote={project ? "icon" : undefined}
            />
          ) : (
            <span className="pr-2">
              <VoteCount count={like.count} iconOnly />
            </span>
          )}
          <Link
            href={isDetailView ? "#comentarios" : `${postHref}#comentarios`}
            aria-label={`${post.commentCount} ${post.commentCount === 1 ? "comentário" : "comentários"}`}
            className={pillClasses}
          >
            <MessageCircle className="size-[1.125rem]" aria-hidden="true" />
            <span className="tabular-nums">{post.commentCount}</span>
            <LinkPending />
          </Link>
          {/* So aparece quando o texto pode mesmo sair do clube. */}
          {isOwn || post.allowExternalShare ? (
            <ShareButton
              subject={shareSubject}
              label={`Compartilhar post de ${authorLabel}`}
              className={cn(pillClasses, "tip min-w-11 justify-center")}
            >
              <Share className="size-[1.125rem]" aria-hidden="true" />
            </ShareButton>
          ) : null}
          <button
            type="button"
            aria-pressed={saved}
            aria-label={`Salvar post de ${authorLabel}`}
            data-tip={saved ? "Salvo" : "Salvar"}
            onClick={() => void handleToggleSaved()}
            className="tip ml-auto hidden size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring md:flex"
          >
            <Bookmark
              key={String(saved)}
              className={cn("size-5", saved && "fill-current", savePopping && "save-pop")}
              aria-hidden="true"
            />
          </button>
        </div>

        {showReport ? (
          <ReportInline
            targetType="post"
            targetId={post.id}
            onClose={() => setShowReport(false)}
          />
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        description={
          project
            ? "O projeto some junto com os votos e comentários. Não dá para desfazer."
            : "O post some junto com os comentários. Não dá para desfazer."
        }
        confirmLabel={project ? "Apagar projeto" : "Apagar post"}
        onConfirm={() => void handleDelete()}
        returnFocusRef={menuTriggerRef}
      />
      {project ? (
        <Sheet open={isEditing} onOpenChange={setIsEditing}>
          <SheetContent
            title="Editar projeto"
            className="sm:max-w-xl"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              menuTriggerRef.current?.focus();
            }}
          >
            <ProjectForm
              post={post}
              onSaved={() => {
                setIsEditing(false);
                showToast("Projeto salvo.");
                router.refresh();
              }}
            />
          </SheetContent>
        </Sheet>
      ) : null}
    </article>
  );
}
