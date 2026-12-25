"use client";

import Image from "next/image";
import Link from "@/components/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CornerDownRight,
  Ellipsis,
  Flag,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  deleteCommentAction,
  updateCommentAction,
} from "@/app/(club)/actions";
import { Mascot } from "@/components/brand";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { countReplies, findComment } from "@/lib/comment-tree";
import type { ClientCommentNode } from "@/lib/presentation";
import { cn } from "@/lib/utils";
import { CommentComposer, type ReplyTarget } from "./comment-composer";
import { ConfirmDialog } from "./confirm-dialog";
import { LikeButton, pillClasses, smallPillClasses } from "./like-button";
import { MemberAvatar } from "./member-avatar";
import { MentionText } from "./mention-text";
import { MentionTextarea } from "./mention-textarea";
import { RelativeTime } from "./relative-time";
import { ReportInline } from "./report-inline";
import { useToast } from "./toast";
import { useLike } from "./use-like";

/** Niveis visiveis antes de "Ver mais". O CSS usa `md` como divisa. */
const MOBILE_LEVELS = 3;
const DESKTOP_LEVELS = 5;
const DESKTOP_QUERY = "(min-width: 48rem)";
const FOCUS_PARAM = "conversa";

const repliesLabel = (count: number) =>
  `${count} ${count === 1 ? "resposta" : "respostas"}`;

interface TreeContext {
  postAuthorId: string;
  viewerUserId: string;
  viewerIsAdmin: boolean;
  replyToId: string | null;
  highlightId: string | null;
  onReply: (target: ReplyTarget) => void;
  focusHref: (commentId: string) => string;
}

interface CommentNodeProps {
  node: ClientCommentNode;
  /** Nivel na tela, que recomeca em zero na conversa aberta por "Ver mais". */
  level: number;
  isLast: boolean;
  onCollapseParent?: () => void;
  tree: TreeContext;
}

function CommentNode({
  node,
  level,
  isLast,
  onCollapseParent,
  tree,
}: CommentNodeProps) {
  const router = useRouter();
  const showToast = useToast();
  const rowRef = useRef<HTMLDivElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editBody, setEditBody] = useState(node.body);
  const [showReport, setShowReport] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const like = useLike({
    targetType: "comment",
    targetId: node.id,
    initialLiked: node.likedByViewer,
    initialCount: node.likeCount,
  });

  const isOwn = !node.isDeleted && node.authorId === tree.viewerUserId;
  const canDelete = !node.isDeleted && (isOwn || tree.viewerIsAdmin);
  const authorLabel = node.isDeleted
    ? "Comentário apagado"
    : (node.author?.displayName ?? "Membro");
  const replyCount = countReplies(node);
  const hasReplies = replyCount > 0;
  const isNew = tree.highlightId === node.id;
  const errorMessage = actionError ?? like.errorMessage;

  const cutOnDesktop = level + 1 >= DESKTOP_LEVELS;
  const cutOnMobile = level + 1 >= MOBILE_LEVELS;

  useEffect(() => {
    if (!isNew) {
      return;
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rowRef.current?.scrollIntoView({
      block: "center",
      behavior: still ? "auto" : "smooth",
    });
  }, [isNew]);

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
      () =>
        updateCommentAction({
          commentId: node.id,
          postId: node.postId,
          body: editBody.trim(),
        }),
      "Não foi possível salvar a edição."
    );
    if (saved) {
      setIsEditing(false);
      router.refresh();
    }
  }

  async function handleDelete() {
    const deleted = await run(
      () => deleteCommentAction({ commentId: node.id, postId: node.postId }),
      "Não foi possível apagar."
    );
    if (deleted) {
      showToast("Comentário apagado.", "idle");
      router.refresh();
    }
  }

  const toggleCollapsed = () => setCollapsed((previous) => !previous);

  return (
    <li className="relative pt-2.5">
      {onCollapseParent ? (
        <>
          {/* Cotovelo ate o avatar e trilho que segue para o proximo irmao. */}
          <span
            aria-hidden="true"
            className="absolute top-0 left-[calc(1rem-var(--indent)-1px)] h-6.5 w-[calc(var(--indent)-1rem-2px)] rounded-bl-xl border-b-2 border-l-2 border-rail"
          />
          {!isLast ? (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-[calc(1rem-var(--indent)-1px)] w-0.5 bg-rail"
            />
          ) : null}
          {/* Atalho de mouse e toque: o botao com texto fica no comentario pai. */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={onCollapseParent}
            className={cn(
              "absolute top-0 left-[calc(1rem-var(--indent)-10px)] w-5 cursor-pointer",
              isLast ? "h-6" : "bottom-0"
            )}
          />
        </>
      ) : null}

      <div ref={rowRef} className={cn("flex gap-2.5", isNew && "drop-in")}>
        <div className="flex shrink-0 flex-col items-center">
          {node.isDeleted || !node.author ? (
            <span
              aria-hidden="true"
              className="size-8 rounded-full bg-muted"
            />
          ) : (
            <MemberAvatar
              author={node.author}
              fallbackSeed={node.authorId ?? node.id}
              loving={like.bursting}
              className="size-8"
            />
          )}
          {hasReplies ? (
            <div
              className={cn(
                "flex flex-1 flex-col items-center",
                cutOnDesktop && "hidden",
                cutOnMobile && !cutOnDesktop && "max-md:hidden"
              )}
            >
              <span aria-hidden="true" className="w-0.5 flex-1 bg-rail" />
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-expanded={!collapsed}
                aria-label={`${collapsed ? "Mostrar" : "Recolher"} ${repliesLabel(replyCount)} de ${authorLabel}`}
                className="relative flex size-5 items-center justify-center rounded-full border-2 border-rail bg-background outline-none before:absolute before:-inset-3 hover:border-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                {collapsed ? (
                  <Plus className="size-3" aria-hidden="true" />
                ) : (
                  <Minus className="size-3" aria-hidden="true" />
                )}
              </button>
              <span
                aria-hidden="true"
                className={cn("h-1.5 w-0.5", !collapsed && "bg-rail")}
              />
            </div>
          ) : null}
        </div>

        <div
          className={cn(
            "-ml-1.5 min-w-0 flex-1 rounded-xl px-1.5 pt-1",
            isNew && "comment-highlight",
            tree.replyToId === node.id && "bg-accent"
          )}
        >
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm">
            {!node.isDeleted && node.author?.handle ? (
              <Link
                href={`/membros/${node.author.handle}`}
                className="rounded-sm font-bold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                {authorLabel}
              </Link>
            ) : (
              <span
                className={cn(
                  "font-bold",
                  node.isDeleted && "text-muted-foreground"
                )}
              >
                {authorLabel}
              </span>
            )}
            {!node.isDeleted && node.authorId === tree.postAuthorId ? (
              <span className="rounded-full bg-brand-yellow px-2 py-px text-xs font-bold text-brand-ink">
                Autor
              </span>
            ) : null}
            <span className="text-muted-foreground">
              <RelativeTime iso={node.createdAt} />
              {node.editedAt ? " · editado" : null}
            </span>
          </p>

          {errorMessage ? (
            <Alert variant="destructive" className="my-2">
              <AlertCircle aria-hidden="true" />
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          {node.isDeleted ? (
            <p className="pb-2 text-sm text-muted-foreground">
              Este sumiu. As respostas ficaram.
            </p>
          ) : isEditing ? (
            <form onSubmit={handleSaveEdit} className="space-y-2 py-2">
              <MentionTextarea
                aria-label="Editar comentário"
                value={editBody}
                onValueChange={setEditBody}
                maxLength={3000}
                rows={2}
                required={node.media === null}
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
          ) : (
            <>
              {node.body ? (
                <p className="mt-0.5 text-[0.9375rem] leading-normal break-words whitespace-pre-wrap">
                  <MentionText text={node.body} mentions={node.mentions} />
                </p>
              ) : null}
              {node.media ? (
                <Image
                  src={node.media.url}
                  alt={
                    node.media.source === "giphy"
                      ? "GIF anexado"
                      : "Imagem anexada"
                  }
                  width={node.media.width ?? 640}
                  height={node.media.height ?? 480}
                  unoptimized
                  className="mt-2 max-h-64 w-full max-w-xs rounded-xl bg-muted object-cover"
                />
              ) : null}

              <div className="-ml-2 flex items-center gap-0.5">
                <LikeButton
                  like={like}
                  targetLabel={`comentário de ${authorLabel}`}
                  size="sm"
                />
                <button
                  type="button"
                  onClick={() =>
                    tree.onReply({ id: node.id, authorLabel, level })
                  }
                  aria-label={`Responder ${authorLabel}`}
                  className={cn(pillClasses, smallPillClasses)}
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                  Responder
                </button>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger
                    ref={menuTriggerRef}
                    disabled={isPending}
                    aria-label={`Mais opções do comentário de ${authorLabel}`}
                    className={cn(pillClasses, smallPillClasses, "px-2.5")}
                  >
                    <Ellipsis className="size-4" aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {isOwn ? (
                      <DropdownMenuItem
                        onSelect={() => {
                          setEditBody(node.body);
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
              </div>
            </>
          )}

          {showReport ? (
            <ReportInline
              targetType="comment"
              targetId={node.id}
              onClose={() => setShowReport(false)}
            />
          ) : null}

          {hasReplies && collapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              className={cn(
                "min-h-11 rounded-sm text-sm font-bold text-primary-text outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring",
                cutOnDesktop && "hidden",
                cutOnMobile && !cutOnDesktop && "max-md:hidden"
              )}
            >
              {repliesLabel(replyCount)}
            </button>
          ) : null}

          {hasReplies && cutOnMobile ? (
            <Link
              href={tree.focusHref(node.id)}
              className={cn(
                "flex min-h-11 w-fit items-center gap-2 rounded-sm text-sm font-bold text-primary-text outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring",
                !cutOnDesktop && "md:hidden"
              )}
            >
              <CornerDownRight className="size-4" aria-hidden="true" />
              Ver mais {repliesLabel(replyCount)}
            </Link>
          ) : null}
        </div>
      </div>

      {hasReplies && !cutOnDesktop ? (
        <div
          className={cn("collapse-rows", cutOnMobile && "max-md:hidden")}
          data-collapsed={collapsed}
        >
          <ul className="pl-(--indent)">
            {node.replies.map((reply, index) => (
              <CommentNode
                key={reply.id}
                node={reply}
                level={level + 1}
                isLast={index === node.replies.length - 1}
                onCollapseParent={toggleCollapsed}
                tree={tree}
              />
            ))}
          </ul>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        description={
          hasReplies
            ? "O comentário some, mas as respostas ficam. Não dá para desfazer."
            : "O comentário some para todo mundo. Não dá para desfazer."
        }
        confirmLabel="Apagar"
        onConfirm={() => void handleDelete()}
        returnFocusRef={menuTriggerRef}
      />
    </li>
  );
}

export interface CommentTreeProps {
  postId: string;
  postAuthorId: string;
  comments: readonly ClientCommentNode[];
  viewerUserId: string;
  viewerIsAdmin: boolean;
}

export function CommentTree({
  postId,
  postAuthorId,
  comments,
  viewerUserId,
  viewerIsAdmin,
}: CommentTreeProps) {
  const router = useRouter();
  const pathname = usePathname();
  const focusId = useSearchParams().get(FOCUS_PARAM);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const focused = focusId ? findComment(comments, focusId) : null;
  const visible = focused ? [focused] : comments;

  const focusHref = (commentId: string) =>
    `${pathname}?${FOCUS_PARAM}=${encodeURIComponent(commentId)}#comentarios`;

  const tree: TreeContext = {
    postAuthorId,
    viewerUserId,
    viewerIsAdmin,
    replyToId: replyTo?.id ?? null,
    highlightId,
    focusHref,
    onReply: (target) => {
      setReplyTo(target);
      textareaRef.current?.focus({ preventScroll: true });
    },
  };

  function handlePublished(commentId: string, parent: ReplyTarget | null) {
    setHighlightId(commentId);
    // A resposta cairia atras de "Ver mais": abre a conversa a partir do pai.
    const levels = window.matchMedia(DESKTOP_QUERY).matches
      ? DESKTOP_LEVELS
      : MOBILE_LEVELS;
    if (parent && parent.level + 1 >= levels) {
      router.push(focusHref(parent.id));
    } else if (!parent && focused) {
      router.push(`${pathname}#comentarios`);
    }
    // Mantem o alvo se o Member ja escolheu outro enquanto este era enviado.
    setReplyTo((current) => (current?.id === parent?.id ? null : current));
  }

  return (
    <section
      id="comentarios"
      aria-label="Comentários"
      className="flex flex-1 scroll-mt-16 flex-col"
    >
      <div className="flex-1 pt-2 pb-6">
        {focused ? (
          <Link
            href={`${pathname}#comentarios`}
            className="flex min-h-11 w-fit items-center gap-2 rounded-sm text-sm font-bold text-primary-text outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Ver a conversa toda
          </Link>
        ) : null}

        {visible.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-10 text-center">
            <Mascot name="pitaco" className="w-32" decorative />
            <p className="mt-4 font-heading text-xl font-extrabold">
              Ninguém deu pitaco ainda.
            </p>
            <p className="mt-1 text-muted-foreground">
              O Pitaco está se segurando. Vai na frente.
            </p>
          </div>
        ) : (
          <ul className="[--indent:1.75rem] md:[--indent:2.25rem]">
            {visible.map((node) => (
              <CommentNode
                key={node.id}
                node={node}
                level={0}
                isLast
                tree={tree}
              />
            ))}
          </ul>
        )}
      </div>

      <CommentComposer
        postId={postId}
        replyTo={replyTo}
        textareaRef={textareaRef}
        onCancelReply={() => setReplyTo(null)}
        onPublished={handlePublished}
      />
    </section>
  );
}
