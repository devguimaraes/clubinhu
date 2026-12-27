"use client";

import {
  ALLOWED_IMAGE_MIME_TYPES,
  type AllowedImageMimeType,
  type MediaPurpose,
  UPLOAD_LIMITS,
} from "@/db/constants";
import { shrinkImage } from "@/lib/shrink-image";

export interface SelectedGiphyGif {
  id: string;
  title: string;
  previewUrl: string;
  url: string;
  width: number | null;
  height: number | null;
}

export interface UploadedR2Attachment {
  kind: "r2";
  mediaAssetId: string;
  previewUrl: string;
  label: string;
}

export interface SelectedGiphyAttachment {
  kind: "giphy";
  externalUrl: string;
  previewUrl: string;
  width: number | null;
  height: number | null;
  label: string;
}

export type ComposerAttachment =
  | UploadedR2Attachment
  | SelectedGiphyAttachment;

function isAllowedMimeType(mime: string): mime is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime);
}

interface PresignResponsePayload {
  mediaAssetId: string;
  uploadUrl: string;
  method: string;
  headers: Record<string, string>;
}

/** Lado maior, em px. O avatar aparece pequeno; o resto vai ate a tela cheia. */
const MAX_SIDE: Record<MediaPurpose, number> = {
  avatar: 512,
  post: 2048,
  comment: 2048,
};

export async function uploadImageToR2(
  original: File,
  purpose: MediaPurpose,
  maxSide: number = MAX_SIDE[purpose]
): Promise<UploadedR2Attachment> {
  if (!isAllowedMimeType(original.type)) {
    throw new Error("Formato não suportado. Use JPG, PNG, WebP ou GIF.");
  }

  const limits = UPLOAD_LIMITS[purpose];
  const file = await shrinkImage(original, {
    maxSide,
    maxBytes: limits.maxImageBytes,
  });
  const maxBytes =
    file.type === "image/gif" ? limits.maxGifBytes : limits.maxImageBytes;
  if (file.size <= 0 || file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(
      `${file.type === "image/gif" ? "O GIF" : "A imagem"} precisa ter até ${maxMb} MB.`
    );
  }

  const presignResponse = await fetch("/api/media/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      purpose,
      mimeType: file.type,
      sizeBytes: file.size,
    }),
  });

  if (!presignResponse.ok) {
    const errPayload = (await presignResponse.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(
      errPayload?.message ?? "Upload de mídia indisponível no momento."
    );
  }

  const presign = (await presignResponse.json()) as PresignResponsePayload;
  const uploadResponse = await fetch(presign.uploadUrl, {
    method: presign.method || "PUT",
    headers: presign.headers,
    body: file,
  });

  if (!uploadResponse.ok) {
    throw new Error("Falha ao enviar a imagem para o armazenamento.");
  }

  return {
    kind: "r2",
    mediaAssetId: presign.mediaAssetId,
    previewUrl: URL.createObjectURL(file),
    label: file.name || "Imagem anexada",
  };
}
