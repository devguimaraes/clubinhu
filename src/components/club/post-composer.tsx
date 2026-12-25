"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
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
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { UPLOAD_LIMITS } from "@/db/constants";
import { GifPicker } from "./gif-picker";
import {
  type ComposerAttachment,
  type SelectedGiphyGif,
  uploadImageToR2,
} from "./media-upload-helper";

export interface ComposerTopicOption {
  id: string;
  slug: string;
  name: string;
}

export interface PostComposerProps {
  topics: readonly ComposerTopicOption[];
  defaultTopicSlug?: string;
}

export function PostComposer({ topics, defaultTopicSlug }: PostComposerProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initialTopic =
    topics.find((t) => t.slug === defaultTopicSlug)?.id ?? topics[0]?.id ?? "";

  const [topicId, setTopicId] = useState(initialTopic);
  const [body, setBody] = useState("");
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
      });

      if (!result.ok) {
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
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="shadow-none">
      <CardContent className="pt-5">
        <form onSubmit={handleSubmit} className="space-y-3">
          {errorMessage ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <Textarea
            placeholder="Compartilhe uma dúvida, aprendizado, case ou referência com a comunidade..."
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={5000}
            rows={3}
            className="resize-y border-0 bg-muted/35 shadow-none focus-visible:bg-background"
          />

          {attachments.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {attachments.map((item, index) => (
                <div
                  key={`${item.kind}-${index}-${item.previewUrl}`}
                  className="relative aspect-video overflow-hidden rounded-md border bg-muted"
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
                    className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition hover:bg-background"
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="Tópico da publicação"
                value={topicId}
                onChange={(event) => setTopicId(event.target.value)}
                className="h-9 max-w-28 rounded-lg border border-input bg-background px-2 sm:max-w-none sm:px-2.5 text-xs font-medium outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring"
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
                disabled={remainingSlots === 0}
                onClick={() => setShowGifPicker((prev) => !prev)}
              >
                <Sparkles aria-hidden="true" />
                <span>GIF</span>
              </Button>
            </div>

            <div className="flex items-center gap-2">
              {attachments.length > 0 ? (
                <span className="font-mono text-[11px] text-muted-foreground">
                  {attachments.length}/{maxFiles}
                </span>
              ) : null}
              <Button
                type="submit"
                size="sm"
                disabled={
                  isSubmitting ||
                  isUploading ||
                  topics.length === 0 ||
                  (body.trim().length === 0 && attachments.length === 0)
                }
              >
                {isSubmitting ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Send aria-hidden="true" />
                )}
                Publicar
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
