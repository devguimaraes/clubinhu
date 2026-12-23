import {
  type AllowedImageMimeType,
  type MediaPurpose,
  UPLOAD_LIMITS,
} from "@/db/constants";
import type { MediaStorage } from "@/lib/seams/media-storage";
import { MediaError } from "./errors";

export function getMaxUploadBytes(
  purpose: MediaPurpose,
  mimeType: AllowedImageMimeType
): number {
  const limits = UPLOAD_LIMITS[purpose];
  return mimeType === "image/gif" ? limits.maxGifBytes : limits.maxImageBytes;
}

export function detectImageMimeFromMagicBytes(
  bytes: Uint8Array
): AllowedImageMimeType | null {
  // JPEG: FF D8 FF
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // GIF: GIF87a ou GIF89a
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return "image/gif";
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export interface R2AssetVerificationInput {
  id: string;
  purpose: MediaPurpose;
  storageKey: string;
  mimeType: AllowedImageMimeType;
  sizeBytes: number;
}

function normalizeContentType(headerValue: string | null): string | null {
  if (!headerValue) {
    return null;
  }
  const mediaType = headerValue.split(";", 1)[0]?.trim().toLowerCase();
  return mediaType && mediaType.length > 0 ? mediaType : null;
}

export async function verifyUploadedR2Asset(
  mediaStorage: MediaStorage,
  asset: R2AssetVerificationInput
): Promise<void> {
  if (!mediaStorage.inspectObject) {
    return;
  }

  const inspected = await mediaStorage.inspectObject(asset.storageKey, 16);
  if (!inspected) {
    throw new MediaError(
      "MEDIA_MISMATCH",
      400,
      "Arquivo de mídia não encontrado no armazenamento."
    );
  }

  const maxAllowed = getMaxUploadBytes(asset.purpose, asset.mimeType);
  if (inspected.size <= 0 || inspected.size > maxAllowed) {
    throw new MediaError(
      "MEDIA_MISMATCH",
      400,
      "O tamanho do arquivo enviado excede o limite permitido."
    );
  }

  if (inspected.size !== asset.sizeBytes) {
    throw new MediaError(
      "MEDIA_MISMATCH",
      400,
      "O tamanho do arquivo enviado não corresponde ao upload autorizado."
    );
  }

  const actualContentType = normalizeContentType(inspected.contentType);
  if (actualContentType !== asset.mimeType) {
    throw new MediaError(
      "MEDIA_MISMATCH",
      400,
      "O tipo do arquivo enviado não corresponde ao tipo autorizado."
    );
  }

  const detectedMime = detectImageMimeFromMagicBytes(inspected.header);
  if (detectedMime !== asset.mimeType) {
    throw new MediaError(
      "MEDIA_MISMATCH",
      400,
      "O conteúdo real do arquivo não corresponde a uma imagem válida."
    );
  }
}
