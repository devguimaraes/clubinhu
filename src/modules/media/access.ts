import type { MediaSource, MediaStatus } from "@/db/constants";
import {
  DEFAULT_PRESIGNED_GET_TTL_SECONDS,
  MAX_PRESIGNED_GET_TTL_SECONDS,
  type MediaStorage,
} from "@/lib/seams/media-storage";

export interface ReadableMediaAssetRef {
  id: string;
  source: MediaSource;
  status: MediaStatus;
  storageKey: string | null;
}

export interface SignedMediaReadUrl {
  url: string;
  expiresAt: Date;
}

export interface SignedMediaReadOptions {
  expiresInSeconds?: number;
}

export async function getSignedMediaReadUrls(
  mediaStorage: MediaStorage,
  assets: readonly ReadableMediaAssetRef[],
  options: SignedMediaReadOptions = {}
): Promise<Record<string, SignedMediaReadUrl>> {
  const requested = options.expiresInSeconds ?? DEFAULT_PRESIGNED_GET_TTL_SECONDS;
  const ttl =
    Number.isFinite(requested) && requested >= 1
      ? Math.min(Math.floor(requested), MAX_PRESIGNED_GET_TTL_SECONDS)
      : DEFAULT_PRESIGNED_GET_TTL_SECONDS;

  const eligible = assets.filter(
    (asset): asset is ReadableMediaAssetRef & { storageKey: string } =>
      asset.source === "r2" &&
      asset.status === "attached" &&
      asset.storageKey !== null
  );

  const entries = await Promise.all(
    eligible.map(async (asset) => {
      const signed = await mediaStorage.createPresignedGet({
        storageKey: asset.storageKey,
        expiresInSeconds: ttl,
      });
      return [asset.id, { url: signed.url, expiresAt: signed.expiresAt }] as const;
    })
  );

  const result: Record<string, SignedMediaReadUrl> = {};
  for (const [id, signed] of entries) {
    result[id] = signed;
  }
  return result;
}
