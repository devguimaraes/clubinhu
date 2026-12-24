"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Flag,
  Heart,
  ImagePlus,
  Loader2,
  MessageSquare,
  Pencil,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  createCommentAction,
  deleteCommentAction,
  toggleLikeAction,
  updateCommentAction,
} from "@/app/(club)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ClientCommentNode } from "@/lib/presentation";
import { cn } from "@/lib/utils";
import { GifPicker } from "./gif-picker";
import {
  type ComposerAttachment,
  type SelectedGiphyGif,
  uploadImageToR2,
} from "./media-upload-helper";
import { ReportInline } from "./report-inline";

const MAX_VISUAL_INDENT_DEPTH = 4;

interface CommentComposerProps {
  postId: string;
  parentCommentId?: string | null;
  placeholder?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}

export function CommentComposer({
  postId,
  parentCommentId = null,
  placeholder = "Escreva um comentário...",
  onSuccess,
  onCancel,
  autoFocus = false,
}: CommentComposerProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [body, setBody] = useState("");
  const [attachment, setAttachment] = useState<ComposerAttachment | null>(null);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setErrorMessage(null);
    setIsUploading(true);
    try {
      const uploaded = await uploadImageToR2(file, "comment");
      if (attachment?.kind === "r2" && attachment.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(attachment.previewUrl);
      }
      setAttachment(uploaded);
      setShowGifPicker(false);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a imagem."
      );
    } finally {
      setIsUploading(false);
    }
  }

  function handleSelectGif(gif: SelectedGiphyGif) {
    if (attachment?.kind === "r2" && attachment.previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(attachment.previewUrl);
    }
    setAttachment({
      kind: "giphy",
      externalUrl: gif.url,
      previewUrl: gif.previewUrl,
      width: gif.width,
      height: gif.height,
      label: gif.title || "GIF",
    });
    setShowGifPicker(false);
  }

  function clearAttachment() {
    if (attachment?.kind === "r2" && attachment.previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(attachment.previewUrl);
    }
    setAttachment(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const result = await createCommentAction({
        postId,
        parentCommentId,
        body: body.trim(),
        mediaAssetId: attachment?.kind === "r2" ? attachment.mediaAssetId : null,
        giphyAttachment:
          attachment?.kind === "giphy"
            ? {
                externalUrl: attachment.externalUrl,
                width: attachment.width ?? undefined,
                height: attachment.height ?? undefined,
              }
            : null,
      });

      if (!result.ok) {
        setErrorMessage(
          result.error ?? "Não foi possível publicar o comentário."
        );
        return;
      }

      clearAttachment();
      setBody("");
      setShowGifPicker(false);
      onSuccess?.();
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <Textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder={placeholder}
        maxLength={3000}
        rows={parentCommentId ? 2 : 3}
        autoFocus={autoFocus}
      />

      {attachment ? (
        <div className="relative inline-block overflow-hidden rounded-md border bg-muted">
          <Image
            src={attachment.previewUrl}
            alt={attachment.label}
            width={320}
            height={160}
            unoptimized
            className="max-h-40 w-auto object-cover"
          />
          <button
            type="button"
            onClick={clearAttachment}
            aria-label="Remover anexo"
            className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {showGifPicker ? (
        <GifPicker
          onSelect={handleSelectGif}
          onClose={() => setShowGifPicker(false)}
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploading ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Imagem</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowGifPicker((prev) => !prev)}
          >
            <Sparkles aria-hidden="true" />
            <span className="hidden sm:inline">GIF</span>
          </Button>
        </div>

        <div className="flex items-center gap-1.5">
          {onCancel ? (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Cancelar
            </Button>
          ) : null}
          <Button
            type="submit"
            size="sm"
            disabled={
              isSubmitting || isUploading || (!body.trim() && !attachment)
            }
          >
            {isSubmitting ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Send aria-hidden="true" />
            )}
            Responder
          </Button>
        </div>
      </div>
    </form>
  );
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

function getInitials(name: string | null | undefined): string {
  if (!name) {
    return "M";
  }
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "M";
  }
  return parts
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

interface CommentNodeProps {
  node: ClientCommentNode;
  viewerUserId: string;
  viewerIsAdmin: boolean;
}

function CommentNode({ node, viewerUserId, viewerIsAdmin }: CommentNodeProps) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [showReply, setShowReply] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editBody, setEditBody] = useState(node.body);
  const [showReport, setShowReport] = useState(false);
  const [liked, setLiked] = useState(node.likedByViewer);
  const [likeCount, setLikeCount] = useState(node.likeCount);
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canEdit = !node.isDeleted && node.authorId === viewerUserId;
  const canDelete =
    !node.isDeleted &&
    (node.authorId === viewerUserId || viewerIsAdmin);
  const authorLabel = node.isDeleted
    ? "Comentário removido"
    : (node.author?.displayName ?? "Membro");

  // Limita recuo visual a 4 níveis para manter legibilidade no mobile e desktop.
  const shouldIndentChild = node.depth < MAX_VISUAL_INDENT_DEPTH;

  async function handleLike() {
    if (isPending || node.isDeleted) {
      return;
    }
    setErrorMessage(null);
    setIsPending(true);
    const prevLiked = liked;
    const prevCount = likeCount;
    setLiked(!prevLiked);
    setLikeCount(Math.max(0, prevCount + (prevLiked ? -1 : 1)));

    try {
      const result = await toggleLikeAction({
        targetType: "comment",
        targetId: node.id,
      });
      if (!result.ok || !result.data) {
        setLiked(prevLiked);
        setLikeCount(prevCount);
        setErrorMessage(result.error ?? "Não foi possível curtir.");
        return;
      }
      setLiked(result.data.liked);
      setLikeCount(result.data.likeCount);
    } finally {
      setIsPending(false);
    }
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsPending(true);

    try {
      const result = await updateCommentAction({
        commentId: node.id,
        postId: node.postId,
        body: editBody.trim(),
      });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível salvar edição.");
        return;
      }
      setIsEditing(false);
      router.refresh();
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Tem certeza de que deseja remover este comentário?")) {
      return;
    }
    setErrorMessage(null);
    setIsPending(true);

    try {
      const result = await deleteCommentAction({
        commentId: node.id,
        postId: node.postId,
      });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível remover.");
        return;
      }
      router.refresh();
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="rounded-lg border bg-card p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? "Expandir respostas" : "Recolher respostas"}
              className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {collapsed ? (
                <ChevronRight className="size-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="size-3.5" aria-hidden="true" />
              )}
            </button>

            {!node.isDeleted ? (
              <Avatar className="size-6 shrink-0">
                {node.author?.avatarUrl ? (
                  <AvatarImage src={node.author.avatarUrl} alt={authorLabel} />
                ) : null}
                <AvatarFallback className="text-[10px]">
                  {getInitials(node.author?.displayName)}
                </AvatarFallback>
              </Avatar>
            ) : null}

            <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
              {!node.isDeleted && node.author?.handle ? (
                <Link
                  href={`/membros/${node.author.handle}`}
                  className="truncate font-medium hover:underline"
                >
                  {authorLabel}
                </Link>
              ) : (
                <span
                  className={cn(
                    "truncate font-medium",
                    node.isDeleted && "italic text-muted-foreground"
                  )}
                >
                  {authorLabel}
                </span>
              )}
              {!node.isDeleted && node.author?.handle ? (
                <span className="font-mono text-[11px] text-muted-foreground">
                  @{node.author.handle}
                </span>
              ) : null}
              <span className="text-muted-foreground">
                {formatDate(node.createdAt)}
              </span>
              {node.editedAt ? (
                <span className="text-muted-foreground">editado</span>
              ) : null}
              {collapsed && node.replies.length > 0 ? (
                <span className="font-mono text-[11px] text-muted-foreground">
                  ({node.replies.length}{" "}
                  {node.replies.length === 1 ? "resposta" : "respostas"})
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {!collapsed ? (
          <div className="mt-2 space-y-2.5 pl-8">
            {errorMessage ? (
              <Alert variant="destructive">
                <AlertCircle aria-hidden="true" />
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            ) : null}

            {node.isDeleted ? (
              <p className="text-xs italic text-muted-foreground">
                Este comentário foi removido, mas as respostas foram preservadas.
              </p>
            ) : isEditing ? (
              <form onSubmit={handleSaveEdit} className="space-y-2">
                <Textarea
                  value={editBody}
                  onChange={(event) => setEditBody(event.target.value)}
                  maxLength={3000}
                  rows={2}
                  required
                />
                <div className="flex items-center justify-end gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsEditing(false);
                      setEditBody(node.body);
                    }}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" size="sm" disabled={isPending}>
                    Salvar
                  </Button>
                </div>
              </form>
            ) : (
              <>
                {node.body ? (
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {node.body}
                  </p>
                ) : null}

                {node.media ? (
                  <div className="max-w-xs overflow-hidden rounded-md border bg-muted">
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
                      className="max-h-64 w-full object-cover"
                    />
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={handleLike}
                    disabled={isPending}
                    aria-pressed={liked}
                  >
                    <Heart
                      className={cn("size-3.5", liked && "fill-current")}
                      aria-hidden="true"
                    />
                    <span className="font-mono">{likeCount}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setShowReply((prev) => !prev)}
                  >
                    <MessageSquare className="size-3.5" aria-hidden="true" />
                    Responder
                  </Button>

                  {canEdit ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => setIsEditing((prev) => !prev)}
                    >
                      <Pencil className="size-3" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">Editar</span>
                    </Button>
                  ) : null}

                  {canDelete ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={handleDelete}
                      disabled={isPending}
                    >
                      <Trash2 className="size-3" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">Apagar</span>
                    </Button>
                  ) : null}

                  {node.authorId && node.authorId !== viewerUserId ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => setShowReport((prev) => !prev)}
                    >
                      <Flag className="size-3" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">Denunciar</span>
                    </Button>
                  ) : null}
                </div>
              </>
            )}

            {showReply ? (
              <div className="pt-2">
                <CommentComposer
                  postId={node.postId}
                  parentCommentId={node.id}
                  placeholder={`Responder a ${authorLabel}...`}
                  autoFocus
                  onSuccess={() => setShowReply(false)}
                  onCancel={() => setShowReply(false)}
                />
              </div>
            ) : null}

            {showReport ? (
              <ReportInline
                targetType="comment"
                targetId={node.id}
                onClose={() => setShowReport(false)}
              />
            ) : null}
          </div>
        ) : null}
      </div>

      {!collapsed && node.replies.length > 0 ? (
        <div
          className={cn(
            "space-y-2 border-l border-border pl-3 sm:pl-4",
            shouldIndentChild ? "ml-3 sm:ml-4" : "ml-1"
          )}
        >
          {node.replies.map((reply) => (
            <CommentNode
              key={reply.id}
              node={reply}
              viewerUserId={viewerUserId}
              viewerIsAdmin={viewerIsAdmin}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export interface CommentTreeProps {
  postId: string;
  comments: readonly ClientCommentNode[];
  viewerUserId: string;
  viewerIsAdmin: boolean;
}

export function CommentTree({
  postId,
  comments,
  viewerUserId,
  viewerIsAdmin,
}: CommentTreeProps) {
  return (
    <section className="space-y-4">
      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-3 text-sm font-medium">Adicionar comentário</h2>
        <CommentComposer postId={postId} />
      </div>

      {comments.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-10 text-center">
          <p className="text-sm font-medium">Nenhum comentário ainda</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Comece a conversa compartilhando sua visão acima.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {comments.map((node) => (
            <CommentNode
              key={node.id}
              node={node}
              viewerUserId={viewerUserId}
              viewerIsAdmin={viewerIsAdmin}
            />
          ))}
        </div>
      )}
    </section>
  );
}
