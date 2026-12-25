"use client";

import Image from "next/image";
import { type ChangeEvent, type FormEvent, useRef, useState } from "react";
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { createPostAction } from "@/app/(club)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { UPLOAD_LIMITS } from "@/db/constants";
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

const POST_MAX = 5_000;

export interface ComposerTopicOption {
  id: string;
  slug: string;
  name: string;
}

export interface PostComposerProps {
  topics: readonly ComposerTopicOption[];
  defaultTopicSlug?: string;
  onPublished: (postId: string) => void;
}

export function PostComposer({
  topics,
  defaultTopicSlug,
  onPublished,
}: PostComposerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initialTopic =
    topics.find((t) => t.slug === defaultTopicSlug)?.id ?? topics[0]?.id ?? "";

  const [topicId, setTopicId] = useState(initialTopic);
  const [body, setBody] = useDraft("post");
  const [allowExternalShare, setAllowExternalShare] = useState(false);
  const [attachments, setAttachments] = useState<ComposerAttachment[]>([]);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const maxFiles = UPLOAD_LIMITS.post.maxFiles;
  const remainingSlots = Math.max(0, maxFiles - attachments.length);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) {
      return;
    }

    const files = Array.from(fileList).slice(0, remainingSlots);
    event.target.value = "";
    setErrorMessage(null);
    setIsUploading(true);

    try {
      const uploaded: ComposerAttachment[] = [];
      for (const file of files) {
        const attachment = await uploadImageToR2(file, "post");
        uploaded.push(attachment);
      }
      setAttachments((prev) => [...prev, ...uploaded].slice(0, maxFiles));
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a imagem agora."
      );
    } finally {
      setIsUploading(false);
    }
  }

  function handleSelectGif(gif: SelectedGiphyGif) {
    if (attachments.length >= maxFiles) {
      return;
    }
    setAttachments((prev) => [
      ...prev,
      {
        kind: "giphy",
        externalUrl: gif.url,
        previewUrl: gif.previewUrl,
        width: gif.width,
        height: gif.height,
        label: gif.title || "GIF",
      },
    ]);
    setShowGifPicker(false);
  }

  function removeAttachment(index: number) {
    setAttachments((prev) => {
      const target = prev[index];
      if (target?.kind === "r2" && target.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((_, idx) => idx !== index);
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!topicId) {
      setErrorMessage("Escolha um tópico para publicar.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const mediaAssetIds = attachments
        .filter((item) => item.kind === "r2")
        .map((item) => item.mediaAssetId);
      const giphyAttachments = attachments
        .filter((item) => item.kind === "giphy")
        .map((item) => ({
          externalUrl: item.externalUrl,
          width: item.width ?? undefined,
          height: item.height ?? undefined,
        }));

      const result = await createPostAction({
        topicId,
        body: body.trim(),
        mediaAssetIds,
        giphyAttachments,
        allowExternalShare,
      });

      if (!result.ok || !result.data) {
        setErrorMessage(
          result.error ?? "Não foi possível publicar agora."
        );
        return;
      }

      for (const item of attachments) {
        if (item.kind === "r2" && item.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
      setBody("");
      setAttachments([]);
      setShowGifPicker(false);
      onPublished(result.data.postId);
    } catch {
      setErrorMessage("Sem conexão. O post não saiu, mas o texto está aqui.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <MentionTextarea
        aria-label="Texto do post"
        placeholder="Conta pra gente. Fica entre nós."
        value={body}
        onValueChange={setBody}
        maxLength={POST_MAX}
        rows={4}
        autoFocus
        className="max-h-[45dvh] min-h-32 md:text-base"
      />

      {attachments.length > 0 ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {attachments.map((item, index) => (
            <div
              key={`${item.kind}-${index}-${item.previewUrl}`}
              className="pop-in relative aspect-video overflow-hidden rounded-md border bg-muted"
            >
              <Image
                src={item.previewUrl}
                alt={item.label}
                fill
                unoptimized
                sizes="200px"
                className="object-cover"
              />
              <button
                type="button"
                onClick={() => removeAttachment(index)}
                aria-label="Remover anexo"
                className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition hover:bg-background"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {showGifPicker ? (
        <GifPicker
          onSelect={handleSelectGif}
          onClose={() => setShowGifPicker(false)}
        />
      ) : null}

      <div className="flex items-center gap-4 border-t pt-3">
        <div className="flex-1 text-sm">
          <label htmlFor="compose-share" className="font-bold">
            Deixar compartilhar fora
          </label>
          <p id="compose-share-hint" className="text-muted-foreground">
            Outros membros podem levar o texto para as redes, com o seu nome.
          </p>
        </div>
        <Switch
          id="compose-share"
          aria-describedby="compose-share-hint"
          checked={allowExternalShare}
          onCheckedChange={setAllowExternalShare}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Tópico do post"
            value={topicId}
            onChange={(event) => setTopicId(event.target.value)}
            className="h-11 max-w-36 rounded-lg border border-input bg-background px-2 sm:max-w-none sm:px-2.5 text-sm font-medium outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </select>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-11"
            disabled={isUploading || remainingSlots === 0}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploading ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus aria-hidden="true" />
            )}
            <span>Imagem</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-11"
            disabled={remainingSlots === 0}
            onClick={() => setShowGifPicker((prev) => !prev)}
          >
            <Sparkles aria-hidden="true" />
            <span>GIF</span>
          </Button>
        </div>

        <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-end">
          <LimitRing length={body.length} max={POST_MAX} />
          {attachments.length > 0 ? (
            <span className="font-mono text-[11px] text-muted-foreground">
              {attachments.length}/{maxFiles}
            </span>
          ) : null}
          <Button
            type="submit"
            className={cn(
              "h-11 overflow-clip max-sm:flex-1",
              isSubmitting && "disabled:opacity-100"
            )}
            disabled={
              isSubmitting ||
              isUploading ||
              topics.length === 0 ||
              (body.trim().length === 0 && attachments.length === 0)
            }
          >
            <SendPlane sending={isSubmitting} icon={Send} className="size-4" />
            Publicar
          </Button>
        </div>
      </div>
    </form>
  );
}
