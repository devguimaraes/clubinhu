"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  Flag,
  Heart,
  Loader2,
  MessageSquare,
  Pencil,
  Pin,
  Trash2,
} from "lucide-react";
import {
  deletePostAction,
  toggleLikeAction,
  togglePostPinAction,
  updatePostAction,
} from "@/app/(club)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { ClientPostView } from "@/lib/presentation";
import { cn } from "@/lib/utils";
import { ReportInline } from "./report-inline";

export interface PostCardProps {
  post: ClientPostView;
  viewerUserId: string;
  viewerIsAdmin: boolean;
  isDetailView?: boolean;
}

function getInitials(name: string | null): string {
  if (!name) {
    return "M";
  }
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "M";
  }
  if (parts.length === 1) {
    return (parts[0] ?? "M").slice(0, 2).toUpperCase();
  }
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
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
  const [liked, setLiked] = useState(post.likedByViewer);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [isLiking, setIsLiking] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [editBody, setEditBody] = useState(post.body);
  const [isSaving, setIsSaving] = useState(false);

  const [showReport, setShowReport] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPinning, setIsPinning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canEdit = post.authorId === viewerUserId;
  const canDelete = post.authorId === viewerUserId || viewerIsAdmin;
  const authorLabel = post.author.displayName ?? "Membro";
  const authorHandle = post.author.handle;
  const safePreviewHref = getSafeHref(post.linkPreview?.url);
  const safePreviewImage = getSafeHref(post.linkPreview?.imageUrl);

  async function handleToggleLike() {
    if (isLiking) {
      return;
    }
    setErrorMessage(null);
    setIsLiking(true);

    const prevLiked = liked;
    const prevCount = likeCount;
    setLiked(!prevLiked);
    setLikeCount(Math.max(0, prevCount + (prevLiked ? -1 : 1)));

    try {
      const result = await toggleLikeAction({
        targetType: "post",
        targetId: post.id,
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
      setIsLiking(false);
    }
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSaving(true);

    try {
      const result = await updatePostAction({
        postId: post.id,
        body: editBody.trim(),
      });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível salvar edição.");
        return;
      }
      setIsEditing(false);
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Tem certeza de que deseja remover esta publicação?")) {
      return;
    }
    setErrorMessage(null);
    setIsDeleting(true);

    try {
      const result = await deletePostAction({ postId: post.id });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível remover.");
        return;
      }
      if (isDetailView) {
        router.push("/feed");
      } else {
        router.refresh();
      }
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleTogglePin() {
    setErrorMessage(null);
    setIsPinning(true);

    try {
      const result = await togglePostPinAction({
        postId: post.id,
        pinned: post.pinnedAt === null,
      });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível atualizar fixação.");
        return;
      }
      router.refresh();
    } finally {
      setIsPinning(false);
    }
  }

  return (
    <Card className="shadow-none">
      <CardContent className="space-y-4 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar className="size-9 shrink-0">
              {post.author.avatarUrl ? (
                <AvatarImage src={post.author.avatarUrl} alt={authorLabel} />
              ) : null}
              <AvatarFallback className="text-xs">
                {getInitials(post.author.displayName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {authorHandle ? (
                  <Link
                    href={`/membros/${authorHandle}`}
                    className="truncate text-sm font-medium hover:underline"
                  >
                    {authorLabel}
                  </Link>
                ) : (
                  <span className="truncate text-sm font-medium">
                    {authorLabel}
                  </span>
                )}
                {authorHandle ? (
                  <span className="truncate font-mono text-xs text-muted-foreground">
                    @{authorHandle}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{formatDate(post.createdAt)}</span>
                {post.editedAt ? <span>editado</span> : null}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {post.pinnedAt ? (
              <Badge variant="default" className="gap-1">
                <Pin className="size-3" aria-hidden="true" />
                <span>Fixado</span>
              </Badge>
            ) : null}
            <Badge variant="secondary" asChild>
              <Link href={`/feed?topico=${encodeURIComponent(post.topic.slug)}`}>
                {post.topic.name}
              </Link>
            </Badge>
          </div>
        </div>

        {errorMessage ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {isEditing ? (
          <form onSubmit={handleSaveEdit} className="space-y-2">
            <Textarea
              value={editBody}
              onChange={(event) => setEditBody(event.target.value)}
              maxLength={5000}
              rows={4}
              required
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsEditing(false);
                  setEditBody(post.body);
                }}
              >
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={isSaving}>
                {isSaving ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : null}
                Salvar
              </Button>
            </div>
          </form>
        ) : post.body ? (
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
            {post.body}
          </p>
        ) : null}

        {post.media.length > 0 ? (
          <div
            className={cn(
              "grid gap-2",
              post.media.length === 1 ? "grid-cols-1" : "grid-cols-2"
            )}
          >
            {post.media.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-lg border bg-muted"
              >
                <Image
                  src={item.url}
                  alt={item.source === "giphy" ? "GIF anexado" : "Imagem anexada"}
                  width={item.width ?? 800}
                  height={item.height ?? 600}
                  unoptimized
                  className="max-h-96 w-full object-cover"
                />
              </div>
            ))}
          </div>
        ) : null}

        {safePreviewHref && post.linkPreview ? (
          <a
            href={safePreviewHref}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex flex-col overflow-hidden rounded-lg border bg-muted/20 transition-colors hover:bg-muted/40 sm:flex-row"
          >
            {safePreviewImage ? (
              <div className="relative aspect-video w-full shrink-0 bg-muted sm:aspect-auto sm:w-40">
                <Image
                  src={safePreviewImage}
                  alt={post.linkPreview.title ?? "Preview do link"}
                  fill
                  unoptimized
                  sizes="160px"
                  className="object-cover"
                />
              </div>
            ) : null}
            <div className="min-w-0 flex-1 space-y-1 p-3">
              {post.linkPreview.siteName ? (
                <p className="truncate font-mono text-[11px] text-muted-foreground">
                  {post.linkPreview.siteName}
                </p>
              ) : null}
              <p className="line-clamp-2 text-sm font-medium">
                {post.linkPreview.title ?? safePreviewHref}
              </p>
              {post.linkPreview.description ? (
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {post.linkPreview.description}
                </p>
              ) : null}
              <span className="inline-flex items-center gap-1 pt-0.5 text-[11px] text-muted-foreground">
                <ExternalLink className="size-3" aria-hidden="true" />
                Abrir link externo
              </span>
            </div>
          </a>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleToggleLike}
              disabled={isLiking}
              className={cn(liked && "text-foreground")}
              aria-pressed={liked}
            >
              <Heart
                className={cn("size-4", liked && "fill-current")}
                aria-hidden="true"
              />
              <span className="font-mono text-xs">{likeCount}</span>
            </Button>

            <Button variant="ghost" size="sm" asChild>
              <Link href={`/posts/${post.id}`}>
                <MessageSquare className="size-4" aria-hidden="true" />
                <span className="font-mono text-xs">{post.commentCount}</span>
              </Link>
            </Button>
          </div>

          <div className="flex items-center gap-1">
            {viewerIsAdmin ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleTogglePin}
                disabled={isPinning}
                title={post.pinnedAt ? "Desafixar" : "Fixar no topo"}
              >
                <Pin className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {post.pinnedAt ? "Desafixar" : "Fixar"}
                </span>
              </Button>
            ) : null}

            {canEdit ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsEditing((prev) => !prev)}
                title="Editar"
              >
                <Pencil className="size-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Editar</span>
              </Button>
            ) : null}

            {canDelete ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                disabled={isDeleting}
                title="Remover"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Apagar</span>
              </Button>
            ) : null}

            {post.authorId !== viewerUserId ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowReport((prev) => !prev)}
                title="Denunciar"
              >
                <Flag className="size-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Denunciar</span>
              </Button>
            ) : null}
          </div>
        </div>

        {showReport ? (
          <ReportInline
            targetType="post"
            targetId={post.id}
            onClose={() => setShowReport(false)}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}
