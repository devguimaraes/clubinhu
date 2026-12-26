"use client";

import { type ChangeEvent, useState } from "react";
import { UPLOAD_LIMITS } from "@/db/constants";
import { type ComposerAttachment, uploadImageToR2 } from "./media-upload-helper";

const MAX_FILES = UPLOAD_LIMITS.post.maxFiles;

function release(item: ComposerAttachment | undefined) {
  if (item?.kind === "r2" && item.previewUrl.startsWith("blob:")) {
    URL.revokeObjectURL(item.previewUrl);
  }
}

/** Imagens de um Post ou projeto: envio, limite e remocao. */
export function useAttachments({
  initial = [],
  onError,
}: {
  initial?: readonly ComposerAttachment[];
  onError: (message: string | null) => void;
}) {
  const [attachments, setAttachments] = useState<ComposerAttachment[]>([
    ...initial,
  ]);
  const [isUploading, setIsUploading] = useState(false);
  const remainingSlots = Math.max(0, MAX_FILES - attachments.length);

  const add = (items: readonly ComposerAttachment[]) =>
    setAttachments((current) => [...current, ...items].slice(0, MAX_FILES));

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).slice(0, remainingSlots);
    event.target.value = "";
    if (files.length === 0) {
      return;
    }
    onError(null);
    setIsUploading(true);
    try {
      for (const file of files) {
        add([await uploadImageToR2(file, "post")]);
      }
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a imagem agora."
      );
    } finally {
      setIsUploading(false);
    }
  }

  return {
    attachments,
    isUploading,
    maxFiles: MAX_FILES,
    remainingSlots,
    add,
    handleFileChange,
    remove(index: number) {
      release(attachments[index]);
      setAttachments((current) => current.filter((_, at) => at !== index));
    },
    clear() {
      attachments.forEach(release);
      setAttachments([]);
    },
  };
}
