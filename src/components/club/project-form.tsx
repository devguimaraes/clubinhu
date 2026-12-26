"use client";

import { type FormEvent, useRef, useState } from "react";
import { AlertCircle, ImagePlus } from "lucide-react";
import { createPostAction, updatePostAction } from "@/app/(club)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PROJECT_TITLE_MAX, type Segment } from "@/db/constants";
import { useDraft } from "@/lib/draft";
import type { ClientPostView } from "@/lib/presentation";
import { AttachmentGrid } from "./attachment-grid";
import type { ComposerAttachment } from "./media-upload-helper";
import { MentionTextarea } from "./mention-textarea";
import { SegmentSelect } from "./segment-picker";
import { SwitchRow } from "./switch-row";
import { useAttachments } from "./use-attachments";

/** Projeto novo guarda rascunho; edicao parte do que ja foi publicado. */
function useText(draftKey: string, published: string | undefined) {
  const draft = useDraft(draftKey);
  const local = useState(published ?? "");
  return published === undefined ? draft : local;
}

function toAttachments(post: ClientPostView | undefined): ComposerAttachment[] {
  return (post?.media ?? []).map((item) => ({
    kind: "r2",
    mediaAssetId: item.id,
    previewUrl: item.url,
    label: "Imagem do projeto",
  }));
}

const idsOf = (attachments: readonly ComposerAttachment[]) =>
  attachments.flatMap((item) => (item.kind === "r2" ? [item.mediaAssetId] : []));

export function ProjectForm({
  post,
  onSaved,
}: {
  /** O projeto a editar. Sem ele, o formulario publica um novo. */
  post?: ClientPostView;
  onSaved: (postId: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [published] = useState(() => toAttachments(post));
  const [title, setTitle] = useText("projeto-nome", post?.project?.title);
  const [body, setBody] = useText("projeto-texto", post?.body);
  const [url, setUrl] = useState(post?.project?.url ?? "");
  const [inProgress, setInProgress] = useState(
    post?.project?.inProgress ?? false
  );
  const [segment, setSegment] = useState<Segment | null>(null);
  const [allowExternalShare, setAllowExternalShare] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const {
    attachments,
    isUploading,
    remainingSlots,
    handleFileChange,
    remove,
    clear,
  } = useAttachments({ initial: published, onError: setErrorMessage });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);
    const fields = {
      body: body.trim(),
      project: { title: title.trim(), url: url.trim(), inProgress },
    };
    const mediaAssetIds = idsOf(attachments);

    try {
      if (post) {
        const result = await updatePostAction({
          ...fields,
          postId: post.id,
          // So vai quando mudou: imagem que nao carregou aqui nao pode sumir.
          mediaAssetIds:
            mediaAssetIds.join() === idsOf(published).join()
              ? undefined
              : mediaAssetIds,
        });
        if (!result.ok) {
          setErrorMessage(result.error ?? "Não foi possível salvar agora.");
          return;
        }
        onSaved(post.id);
        return;
      }

      const result = await createPostAction({
        ...fields,
        mediaAssetIds,
        segment,
        allowExternalShare,
      });
      if (!result.ok || !result.data) {
        setErrorMessage(result.error ?? "Não foi possível publicar agora.");
        return;
      }
      setTitle("");
      setBody("");
      clear();
      onSaved(result.data.postId);
    } catch {
      setErrorMessage("Sem conexão. Nada foi salvo, mas o texto está aqui.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pt-2">
      <div className="space-y-2">
        <Label htmlFor="project-title">Nome do projeto</Label>
        <Input
          id="project-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={PROJECT_TITLE_MAX}
          autoComplete="off"
          autoFocus={!post}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="project-body">O que foi feito</Label>
        <MentionTextarea
          id="project-body"
          placeholder="Objetivo, o que você fez e o resultado"
          value={body}
          onValueChange={setBody}
          maxLength={5_000}
          rows={4}
          required
          className="max-h-[35dvh] min-h-28"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="project-url">Link (opcional)</Label>
        <Input
          id="project-url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          inputMode="url"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          maxLength={500}
        />
      </div>

      {post ? null : (
        <div className="space-y-2">
          <Label htmlFor="project-segment">Segmento do cliente (opcional)</Label>
          <SegmentSelect
            id="project-segment"
            value={segment}
            onValueChange={setSegment}
            className="w-full"
          />
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            className="hidden"
            aria-label="Imagens do projeto"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="outline"
            className="h-11"
            loading={isUploading}
            disabled={remainingSlots === 0}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploading ? null : <ImagePlus aria-hidden="true" />}
            Adicionar imagens
          </Button>
          <p className="text-sm text-muted-foreground">
            Até 4. A primeira é a capa.
          </p>
        </div>
        <AttachmentGrid attachments={attachments} onRemove={remove} />
      </div>

      <div className="space-y-3">
        <SwitchRow
          id="project-in-progress"
          label="Ainda em andamento"
          checked={inProgress}
          onCheckedChange={setInProgress}
        />
        {post ? null : (
          <SwitchRow
            id="project-share"
            label="Deixar compartilhar fora"
            hint="Outros membros podem levar o texto para as redes, com o seu nome."
            checked={allowExternalShare}
            onCheckedChange={setAllowExternalShare}
          />
        )}
      </div>

      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <Button
        type="submit"
        size="lg"
        className="w-full"
        loading={isSubmitting}
        disabled={isUploading}
      >
        {post ? "Salvar projeto" : "Publicar projeto"}
      </Button>
    </form>
  );
}
