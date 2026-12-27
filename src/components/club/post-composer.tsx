"use client";

import { type FormEvent, useRef, useState } from "react";
import { AlertCircle, ImagePlay, ImagePlus, Loader2, Send } from "lucide-react";
import { createPostAction } from "@/app/(club)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Segment } from "@/db/constants";
import { useDraft } from "@/lib/draft";
import { cn } from "@/lib/utils";
import { AttachmentGrid } from "./attachment-grid";
import { GifPicker } from "./gif-picker";
import type { SelectedGiphyGif } from "./media-upload-helper";
import { LimitRing } from "./limit-ring";
import { MentionTextarea } from "./mention-textarea";
import { SegmentSelect } from "./segment-picker";
import { SendPlane } from "./send-plane";
import { SwitchRow } from "./switch-row";
import { useAttachments } from "./use-attachments";

const POST_MAX = 5_000;
export const POST_PROMPT = "O que você quer contar ou perguntar?";

export interface ComposerTopicOption {
  id: string;
  slug: string;
  name: string;
}

export interface PostComposerProps {
  topics: readonly ComposerTopicOption[];
  defaultTopicSlug?: string;
  /** So entra se nao houver rascunho. */
  starterText?: string;
  onPublished: (postId: string) => void;
}

export function PostComposer({
  topics,
  defaultTopicSlug,
  starterText,
  onPublished,
}: PostComposerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initialTopic =
    topics.find((t) => t.slug === defaultTopicSlug)?.id ?? topics[0]?.id ?? "";

  const [topicId, setTopicId] = useState(initialTopic);
  const [segment, setSegment] = useState<Segment | null>(null);
  const [draft, setBody] = useDraft("post");
  const [touched, setTouched] = useState(false);
  const body = draft || (touched ? "" : (starterText ?? ""));
  const [allowExternalShare, setAllowExternalShare] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    attachments,
    isUploading,
    maxFiles,
    remainingSlots,
    add,
    handleFileChange,
    remove,
    clear,
  } = useAttachments({ onError: setErrorMessage });

  function handleSelectGif(gif: SelectedGiphyGif) {
    add([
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
        segment,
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

      setBody("");
      clear();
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
        placeholder={POST_PROMPT}
        value={body}
        onValueChange={(next) => {
          setTouched(true);
          setBody(next);
        }}
        maxLength={POST_MAX}
        rows={4}
        autoFocus
        className="max-h-[45dvh] min-h-32 md:text-base"
      />

      <AttachmentGrid attachments={attachments} onRemove={remove} />

      {showGifPicker ? (
        <GifPicker
          onSelect={handleSelectGif}
          onClose={() => setShowGifPicker(false)}
        />
      ) : null}

      <div className="border-t pt-3">
        <SwitchRow
          id="compose-share"
          label="Deixar compartilhar fora"
          hint="Outros membros podem levar o texto para as redes, com o seu nome."
          checked={allowExternalShare}
          onCheckedChange={setAllowExternalShare}
        />
      </div>

      <div className="space-y-2 border-t pt-3">
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Tópico do post"
            value={topicId}
            onChange={(event) => setTopicId(event.target.value)}
            className="h-11 min-w-0 rounded-lg border border-input bg-background px-2 text-sm font-medium outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </select>
          <SegmentSelect
            label="Segmento do post"
            value={segment}
            onValueChange={setSegment}
            className="min-w-0"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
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
            <ImagePlay aria-hidden="true" />
            <span>GIF</span>
          </Button>
          {attachments.length > 0 ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {attachments.length}/{maxFiles}
            </span>
          ) : null}

          <div className="ml-auto flex items-center gap-2">
            <LimitRing length={body.length} max={POST_MAX} />
            <Button
              type="submit"
              className={cn(
                "h-11 overflow-clip",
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
      </div>
    </form>
  );
}
