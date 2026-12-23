import { z } from "zod";
import type { Database } from "@/db";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  type AllowedImageMimeType,
  MEDIA_MIME_EXTENSION_MAP,
  MEDIA_PURPOSES,
  type MediaPurpose,
} from "@/db/constants";
import { mediaAssets } from "@/db/schema";
import type { MediaStorage } from "@/lib/seams/media-storage";
import { MediaError } from "./errors";
import { getMaxUploadBytes } from "./validation";

const SAFE_USER_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export const presignUploadInputSchema = z
  .object({
    purpose: z.enum(MEDIA_PURPOSES),
    mimeType: z.enum(ALLOWED_IMAGE_MIME_TYPES, {
      message: "Formato não permitido. Envie JPEG, PNG, WebP ou GIF.",
    }),
    sizeBytes: z
      .number()
      .int("O tamanho do arquivo precisa ser um número inteiro de bytes.")
      .positive("O arquivo não pode estar vazio."),
    width: z.number().int().positive().max(20_000).optional(),
    height: z.number().int().positive().max(20_000).optional(),
  })
  .superRefine((data, ctx) => {
    const maxBytes = getMaxUploadBytes(data.purpose, data.mimeType);
    if (data.sizeBytes > maxBytes) {
      const maxMb = Math.round(maxBytes / (1024 * 1024));
      ctx.addIssue({
        code: "custom",
        path: ["sizeBytes"],
        message: `O arquivo excede o limite de ${maxMb} MB para esse tipo de envio.`,
      });
    }
  });

export type PresignUploadInput = z.input<typeof presignUploadInputSchema>;

export interface MediaUploadIntentResult {
  mediaAssetId: string;
  storageKey: string;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresAt: Date;
  mimeType: AllowedImageMimeType;
  sizeBytes: number;
  purpose: MediaPurpose;
}

export async function createMediaUploadIntent(
  db: Database,
  mediaStorage: MediaStorage,
  userId: string,
  rawInput: PresignUploadInput,
  now: Date = new Date()
): Promise<MediaUploadIntentResult> {
  if (!SAFE_USER_ID_PATTERN.test(userId)) {
    throw new MediaError(
      "VALIDATION_ERROR",
      400,
      "Identificador de usuário inválido para upload."
    );
  }

  const parsed = presignUploadInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new MediaError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Parâmetros de upload inválidos."
    );
  }

  const { purpose, mimeType, sizeBytes, width, height } = parsed.data;
  const mediaAssetId = crypto.randomUUID();
  const extension = MEDIA_MIME_EXTENSION_MAP[mimeType];
  // Chave gerada 100% no servidor, nunca derivada do nome do arquivo enviado pelo cliente.
  const storageKey = `${purpose}/${userId}/${crypto.randomUUID()}.${extension}`;

  const presigned = await mediaStorage.createPresignedPut({
    storageKey,
    contentType: mimeType,
    contentLength: sizeBytes,
  });

  await db.insert(mediaAssets).values({
    id: mediaAssetId,
    ownerUserId: userId,
    purpose,
    source: "r2",
    postId: null,
    commentId: null,
    storageKey,
    externalUrl: null,
    mimeType,
    sizeBytes,
    width: width ?? null,
    height: height ?? null,
    sortOrder: 0,
    status: "pending",
    createdAt: now,
  });

  return {
    mediaAssetId,
    storageKey,
    uploadUrl: presigned.url,
    method: presigned.method,
    headers: presigned.headers,
    expiresAt: presigned.expiresAt,
    mimeType,
    sizeBytes,
    purpose,
  };
}
