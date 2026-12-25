"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  type ChangeEvent,
  type FormEvent,
  type RefObject,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { createCommentAction } from "@/app/(club)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useDraft } from "@/lib/draft";
import { cn } from "@/lib/utils";
import { GifPicker } from "./gif-picker";
import {
  type ComposerAttachment,
  type SelectedGiphyGif,
  uploadImageToR2,
} from "./media-upload-helper";
import { LimitRing } from "./limit-ring";
import { MentionTextarea } from "./mention-textarea";
import { SendPlane } from "./send-plane";

const COMMENT_MAX = 3_000;

export interface ReplyTarget {
  id: string;
  authorLabel: string;
  /** Nivel do comentario na tela. */
  level: number;
}

export interface CommentComposerProps {
  postId: string;
  replyTo: ReplyTarget | null;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onCancelReply: () => void;
  onPublished: (commentId: string, replyTo: ReplyTarget | null) => void;
}

/** Campo unico da pagina do Post, preso ao rodape. */
export function CommentComposer({
  postId,
  replyTo,
  textareaRef,
  onCancelReply,
  onPublished,
}: CommentComposerProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [body, setBody] = useDraft(`comentario:${postId}`);
  const [attachment, setAttachment] = useState<ComposerAttachment | null>(null);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasContent = body.trim().length > 0 || attachment !== null;

  function replaceAttachment(next: ComposerAttachment | null) {
    if (
      attachment?.kind === "r2" &&
      attachment.previewUrl.startsWith("blob:")
    ) {
      URL.revokeObjectURL(attachment.previewUrl);
    }
    setAttachment(next);
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setErrorMessage(null);
    setIsUploading(true);
    try {
      replaceAttachment(await uploadImageToR2(file, "comment"));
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
    replaceAttachment({
      kind: "giphy",
      externalUrl: gif.url,
      previewUrl: gif.previewUrl,
      width: gif.width,
      height: gif.height,
      label: gif.title || "GIF",
    });
    setShowGifPicker(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasContent || isSubmitting || isUploading) {
      return;
    }
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const result = await createCommentAction({
        postId,
        parentCommentId: replyTo?.id ?? null,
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

      if (!result.ok || !result.data) {
        setErrorMessage(
          result.error ?? "Não foi possível publicar o comentário."
        );
        return;
      }

      replaceAttachment(null);
      setBody("");
      setShowGifPicker(false);
      onPublished(result.data.commentId, replyTo);
      router.refresh();
    } catch {
      setErrorMessage("Sem conexão. O comentário não saiu, mas o texto está aqui.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Comentar"
      className="sticky bottom-0 z-20 -mx-4 space-y-2 border-t bg-background px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:mx-0 sm:px-0"
    >
      {replyTo ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-accent pl-3 text-sm text-accent-foreground">
          <span className="truncate">
            Respondendo <strong>{replyTo.authorLabel}</strong>
          </span>
          <button
            type="button"
            onClick={onCancelReply}
            aria-label="Cancelar resposta"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {showGifPicker ? (
        <div className="max-h-[45dvh] overflow-y-auto">
          <GifPicker
            onSelect={handleSelectGif}
            onClose={() => setShowGifPicker(false)}
          />
        </div>
      ) : null}

      {attachment ? (
        <div className="relative w-fit overflow-hidden rounded-xl bg-muted">
          <Image
            src={attachment.previewUrl}
            alt={attachment.label}
            width={320}
            height={160}
            unoptimized
            className="max-h-28 w-auto object-cover"
          />
          <button
            type="button"
            onClick={() => replaceAttachment(null)}
            aria-label="Remover anexo"
            className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-background/90 text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div className="flex items-end gap-0.5">
        <MentionTextarea
          listClassName="absolute inset-x-4 bottom-full mb-2 sm:inset-x-0"
          ref={textareaRef}
          value={body}
          onValueChange={setBody}
          onKeyDown={(event) => {
            if (event.key === "Escape" && replyTo) {
              onCancelReply();
            }
          }}
          aria-label={
            replyTo ? `Resposta para ${replyTo.authorLabel}` : "Comentário"
          }
          placeholder="Dá o seu pitaco"
          maxLength={COMMENT_MAX}
          readOnly={isSubmitting}
          rows={1}
          className="max-h-36 min-h-11 min-w-0 flex-1 resize-none rounded-3xl px-4 py-2.5 md:text-base"
        />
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
          size="icon"
          data-tip="Imagem"
          className="tip ml-1 size-11 rounded-full"
          disabled={isUploading}
          aria-label="Anexar imagem"
          onClick={() => fileInputRef.current?.click()}
        >
          {isUploading ? (
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus className="size-5" aria-hidden="true" />
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          data-tip="GIF"
          className="tip size-11 rounded-full"
          aria-label="Anexar GIF"
          aria-expanded={showGifPicker}
          onClick={() => setShowGifPicker((previous) => !previous)}
        >
          <Sparkles className="size-5" aria-hidden="true" />
        </Button>
        <div className="relative shrink-0">
          <LimitRing
            length={body.length}
            max={COMMENT_MAX}
            className="absolute bottom-full left-1 mb-2"
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Comentar"
            disabled={!hasContent || isSubmitting || isUploading}
            className={cn(
              "size-11 overflow-clip rounded-full transition-[background-color,opacity,scale] duration-200 ease-spring",
              isSubmitting
                ? "disabled:opacity-100"
                : !hasContent && "scale-90"
            )}
          >
            <SendPlane sending={isSubmitting} className="size-5" />
          </Button>
        </div>
      </div>
    </form>
  );
}
