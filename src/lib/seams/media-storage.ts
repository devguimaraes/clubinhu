import { AwsClient } from "aws4fetch";
import type { AllowedImageMimeType } from "@/db/constants";

export const MAX_PRESIGNED_GET_TTL_SECONDS = 600;
export const DEFAULT_PRESIGNED_GET_TTL_SECONDS = 600;
export const DEFAULT_PRESIGNED_PUT_TTL_SECONDS = 300;
export const MAX_PRESIGNED_PUT_TTL_SECONDS = 600;

export interface PresignedPutInput {
  storageKey: string;
  contentType: AllowedImageMimeType;
  contentLength: number;
  expiresInSeconds?: number;
}

export interface PresignedPutResult {
  url: string;
  method: "PUT";
  expiresAt: Date;
  headers: Record<string, string>;
}

export interface PresignedGetInput {
  storageKey: string;
  expiresInSeconds?: number;
}

export interface PresignedGetResult {
  url: string;
  expiresAt: Date;
}

export interface InspectedMediaObject {
  size: number;
  contentType: string | null;
  header: Uint8Array;
}

export interface MediaStorage {
  createPresignedPut(input: PresignedPutInput): Promise<PresignedPutResult>;
  createPresignedGet(input: PresignedGetInput): Promise<PresignedGetResult>;
  deleteObject(storageKey: string): Promise<void>;
  inspectObject?(
    storageKey: string,
    headerBytes?: number
  ): Promise<InspectedMediaObject | null>;
}

function assertValidStorageKey(storageKey: string): void {
  if (!storageKey || storageKey.trim().length === 0) {
    throw new Error("Storage key must not be empty");
  }
  if (
    storageKey.startsWith("/") ||
    storageKey.includes("..") ||
    storageKey.includes("\\") ||
    storageKey.includes("\0")
  ) {
    throw new Error("Invalid storage key");
  }
}

function encodeStorageKey(storageKey: string): string {
  return storageKey
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function normalizeTtl(
  requested: number | undefined,
  defaultSeconds: number,
  maxSeconds: number
): number {
  const value = requested ?? defaultSeconds;
  if (!Number.isFinite(value) || value < 1) {
    throw new RangeError("Presigned URL TTL must be at least 1 second");
  }
  return Math.min(Math.floor(value), maxSeconds);
}

export interface R2StorageAdapterConfig {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  bucket?: R2Bucket;
}

export class R2StorageAdapter implements MediaStorage {
  private readonly aws: AwsClient;
  private readonly bucketUrl: string;
  private readonly bucket?: R2Bucket;

  constructor(config: R2StorageAdapterConfig) {
    if (
      !config.accountId ||
      !config.accessKeyId ||
      !config.secretAccessKey ||
      !config.bucketName
    ) {
      throw new Error("R2 storage adapter requires complete S3 credentials");
    }
    this.aws = new AwsClient({
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      service: "s3",
      region: "auto",
    });
    this.bucketUrl = `https://${config.accountId}.r2.cloudflarestorage.com/${encodeURIComponent(config.bucketName)}`;
    this.bucket = config.bucket;
  }

  private buildObjectUrl(storageKey: string, expiresInSeconds?: number): URL {
    assertValidStorageKey(storageKey);
    const url = new URL(`${this.bucketUrl}/${encodeStorageKey(storageKey)}`);
    if (expiresInSeconds !== undefined) {
      url.searchParams.set("X-Amz-Expires", String(expiresInSeconds));
    }
    return url;
  }

  async createPresignedPut(
    input: PresignedPutInput
  ): Promise<PresignedPutResult> {
    if (!Number.isFinite(input.contentLength) || input.contentLength <= 0) {
      throw new RangeError("Content length must be a positive number");
    }
    const ttl = normalizeTtl(
      input.expiresInSeconds,
      DEFAULT_PRESIGNED_PUT_TTL_SECONDS,
      MAX_PRESIGNED_PUT_TTL_SECONDS
    );
    const url = this.buildObjectUrl(input.storageKey, ttl);
    const signedRequest = await this.aws.sign(
      new Request(url.toString(), {
        method: "PUT",
        headers: {
          "Content-Type": input.contentType,
          "Content-Length": String(Math.floor(input.contentLength)),
        },
      }),
      // allHeaders: true garante que content-type e content-length entrem em X-Amz-SignedHeaders
      // (por padrao aws4fetch os ignora em UNSIGNABLE_HEADERS).
      { aws: { signQuery: true, allHeaders: true } }
    );

    return {
      url: signedRequest.url,
      method: "PUT",
      expiresAt: new Date(Date.now() + ttl * 1000),
      headers: {
        "Content-Type": input.contentType,
      },
    };
  }

  async createPresignedGet(
    input: PresignedGetInput
  ): Promise<PresignedGetResult> {
    const ttl = normalizeTtl(
      input.expiresInSeconds,
      DEFAULT_PRESIGNED_GET_TTL_SECONDS,
      MAX_PRESIGNED_GET_TTL_SECONDS
    );
    const url = this.buildObjectUrl(input.storageKey, ttl);
    const signedRequest = await this.aws.sign(
      new Request(url.toString(), { method: "GET" }),
      { aws: { signQuery: true } }
    );

    return {
      url: signedRequest.url,
      expiresAt: new Date(Date.now() + ttl * 1000),
    };
  }

  async deleteObject(storageKey: string): Promise<void> {
    assertValidStorageKey(storageKey);

    if (this.bucket) {
      await this.bucket.delete(storageKey);
      return;
    }

    const url = this.buildObjectUrl(storageKey);
    const response = await this.aws.fetch(url.toString(), { method: "DELETE" });
    if (!response.ok && response.status !== 404) {
      throw new Error(`Failed to delete R2 object (HTTP ${response.status})`);
    }
  }

  async inspectObject(
    storageKey: string,
    headerBytes = 16
  ): Promise<InspectedMediaObject | null> {
    assertValidStorageKey(storageKey);
    const clampedLength = Math.max(1, Math.min(Math.floor(headerBytes), 64));

    if (this.bucket) {
      const obj = await this.bucket.get(storageKey, {
        range: { offset: 0, length: clampedLength },
      });
      if (!obj) {
        return null;
      }
      const buffer = await obj.arrayBuffer();
      return {
        size: obj.size,
        contentType: obj.httpMetadata?.contentType ?? null,
        header: new Uint8Array(buffer.slice(0, clampedLength)),
      };
    }

    const url = this.buildObjectUrl(storageKey);
    const response = await this.aws.fetch(url.toString(), {
      method: "GET",
      headers: { Range: `bytes=0-${clampedLength - 1}` },
    });
    if (response.status === 404) {
      return null;
    }
    if (!response.ok && response.status !== 206) {
      throw new Error(`Failed to inspect R2 object (HTTP ${response.status})`);
    }
    const contentRange = response.headers.get("Content-Range");
    const totalMatch = contentRange?.match(/\/(\d+)$/);
    const totalSize = totalMatch?.[1]
      ? Number(totalMatch[1])
      : Number(response.headers.get("Content-Length") ?? "0");
    const buffer = await response.arrayBuffer();
    return {
      size: Number.isFinite(totalSize) ? totalSize : 0,
      contentType: response.headers.get("Content-Type"),
      header: new Uint8Array(buffer.slice(0, clampedLength)),
    };
  }
}

export class InMemoryMediaStorage implements MediaStorage {
  readonly objects = new Set<string>();
  readonly objectMetadata = new Map<string, InspectedMediaObject>();
  readonly putRequests: PresignedPutInput[] = [];
  readonly getRequests: PresignedGetInput[] = [];
  readonly deletedKeys: string[] = [];
  failDeleteKeys = new Set<string>();
  failAllDeletes = false;

  setObjectMetadata(storageKey: string, metadata: InspectedMediaObject): void {
    assertValidStorageKey(storageKey);
    this.objects.add(storageKey);
    this.objectMetadata.set(storageKey, metadata);
  }

  async createPresignedPut(
    input: PresignedPutInput
  ): Promise<PresignedPutResult> {
    assertValidStorageKey(input.storageKey);
    if (!Number.isFinite(input.contentLength) || input.contentLength <= 0) {
      throw new RangeError("Content length must be a positive number");
    }
    const ttl = normalizeTtl(
      input.expiresInSeconds,
      DEFAULT_PRESIGNED_PUT_TTL_SECONDS,
      MAX_PRESIGNED_PUT_TTL_SECONDS
    );
    this.putRequests.push(input);
    this.objects.add(input.storageKey);
    return {
      url: `https://in-memory.r2.local/${encodeStorageKey(input.storageKey)}?X-Amz-Expires=${ttl}&method=PUT`,
      method: "PUT",
      expiresAt: new Date(Date.now() + ttl * 1000),
      headers: {
        "Content-Type": input.contentType,
      },
    };
  }

  async createPresignedGet(
    input: PresignedGetInput
  ): Promise<PresignedGetResult> {
    assertValidStorageKey(input.storageKey);
    const ttl = normalizeTtl(
      input.expiresInSeconds,
      DEFAULT_PRESIGNED_GET_TTL_SECONDS,
      MAX_PRESIGNED_GET_TTL_SECONDS
    );
    this.getRequests.push(input);
    return {
      url: `https://in-memory.r2.local/${encodeStorageKey(input.storageKey)}?X-Amz-Expires=${ttl}&method=GET`,
      expiresAt: new Date(Date.now() + ttl * 1000),
    };
  }

  async deleteObject(storageKey: string): Promise<void> {
    assertValidStorageKey(storageKey);
    if (this.failAllDeletes || this.failDeleteKeys.has(storageKey)) {
      throw new Error(`Simulated R2 delete failure for ${storageKey}`);
    }
    this.deletedKeys.push(storageKey);
    this.objects.delete(storageKey);
    this.objectMetadata.delete(storageKey);
  }

  async inspectObject(
    storageKey: string,
    headerBytes = 16
  ): Promise<InspectedMediaObject | null> {
    assertValidStorageKey(storageKey);
    const meta = this.objectMetadata.get(storageKey);
    if (!meta) {
      return null;
    }
    return {
      size: meta.size,
      contentType: meta.contentType,
      header: meta.header.slice(0, headerBytes),
    };
  }
}
