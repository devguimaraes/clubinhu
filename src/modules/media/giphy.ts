import { z } from "zod";
import type { Database } from "@/db";
import { UPLOAD_LIMITS } from "@/db/constants";
import { mediaAssets } from "@/db/schema";
import { MediaError } from "./errors";

export const ALLOWED_GIPHY_HOSTS: ReadonlySet<string> = new Set([
  "media.giphy.com",
  "media0.giphy.com",
  "media1.giphy.com",
  "media2.giphy.com",
  "media3.giphy.com",
  "media4.giphy.com",
  "i.giphy.com",
]);

const GIPHY_API_SEARCH_URL = "https://api.giphy.com/v1/gifs/search";
const GIPHY_TIMEOUT_MS = 3_000;

export function isAllowedGiphyUrl(rawUrl: string): boolean {
  if (!rawUrl || rawUrl.length > 1000) {
    return false;
  }
  if (/[\u0000-\u001f\u007f\\]/.test(rawUrl)) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") {
    return false;
  }
  if (parsed.username !== "" || parsed.password !== "") {
    return false;
  }
  if (parsed.port !== "" && parsed.port !== "443") {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_GIPHY_HOSTS.has(host)) {
    return false;
  }

  const path = parsed.pathname.toLowerCase();
  if (!path.startsWith("/") || !path.endsWith(".gif")) {
    return false;
  }

  return true;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface GiphyRateLimiter {
  check(
    userId: string,
    now?: Date
  ): RateLimitDecision | Promise<RateLimitDecision>;
}

// Fabrica sem estado mutavel em nivel de modulo (compatibilidade com Workers).
export function createInMemoryRateLimiter(options: {
  maxRequests: number;
  windowMs: number;
}): GiphyRateLimiter {
  const buckets = new Map<string, number[]>();

  return {
    check(userId: string, now: Date = new Date()): RateLimitDecision {
      const currentMs = now.getTime();
      const windowStart = currentMs - options.windowMs;
      const existing = buckets.get(userId) ?? [];
      const active = existing.filter((ts) => ts > windowStart);

      if (active.length >= options.maxRequests) {
        const oldest = active[0] ?? currentMs;
        const retryAfterMs = Math.max(1000, oldest + options.windowMs - currentMs);
        buckets.set(userId, active);
        return {
          allowed: false,
          retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
        };
      }

      active.push(currentMs);
      buckets.set(userId, active);
      return { allowed: true, retryAfterSeconds: 0 };
    },
  };
}

function sanitizeGiphyQuery(value: string): string {
  return value
    .replaceAll(/[\u0000-\u001f\u007f]/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();
}

export const giphySearchInputSchema = z.object({
  apiKey: z.string().trim().min(1, "Chave do GIPHY não configurada."),
  userId: z.string().trim().min(1, "Usuário obrigatório."),
  query: z
    .string()
    .transform(sanitizeGiphyQuery)
    .pipe(
      z
        .string()
        .min(1, "Digite um termo para buscar GIFs.")
        .max(80, "A busca pode ter no máximo 80 caracteres.")
    ),
  limit: z.number().int().min(1).max(25).default(12),
  offset: z.number().int().min(0).max(500).default(0),
});

export type GiphySearchParams = z.input<typeof giphySearchInputSchema> & {
  fetchImpl?: typeof fetch;
  rateLimiter?: GiphyRateLimiter;
  now?: Date;
};

const giphyImageVariantSchema = z.object({
  url: z.string(),
  width: z.string().optional(),
  height: z.string().optional(),
});

const giphyApiResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().default(""),
      images: z.object({
        fixed_width: giphyImageVariantSchema.optional(),
        downsized_medium: giphyImageVariantSchema.optional(),
        original: giphyImageVariantSchema.optional(),
      }),
    })
  ),
  pagination: z
    .object({
      total_count: z.number().int().nonnegative().optional(),
      count: z.number().int().nonnegative().optional(),
      offset: z.number().int().nonnegative().optional(),
    })
    .optional(),
});

export interface GiphyGifResult {
  id: string;
  title: string;
  previewUrl: string;
  url: string;
  width: number | null;
  height: number | null;
}

export interface GiphySearchOutput {
  items: GiphyGifResult[];
  offset: number;
  totalCount: number;
}

function parsePositiveDimension(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const num = Number.parseInt(raw, 10);
  return Number.isFinite(num) && num > 0 && num <= 20_000 ? num : null;
}

export async function searchGiphyGifs(
  params: GiphySearchParams
): Promise<GiphySearchOutput> {
  const parsedInput = giphySearchInputSchema.safeParse({
    apiKey: params.apiKey,
    userId: params.userId,
    query: params.query,
    limit: params.limit,
    offset: params.offset,
  });

  if (!parsedInput.success) {
    throw new MediaError(
      "VALIDATION_ERROR",
      400,
      parsedInput.error.issues[0]?.message ?? "Parâmetros de busca inválidos."
    );
  }

  const { apiKey, userId, query, limit, offset } = parsedInput.data;

  if (params.rateLimiter) {
    const decision = await params.rateLimiter.check(userId, params.now);
    if (!decision.allowed) {
      throw new MediaError(
        "RATE_LIMITED",
        429,
        "Muitas buscas de GIF em pouco tempo. Aguarde alguns segundos.",
        { retryAfterSeconds: decision.retryAfterSeconds }
      );
    }
  }

  const searchUrl = new URL(GIPHY_API_SEARCH_URL);
  searchUrl.searchParams.set("api_key", apiKey);
  searchUrl.searchParams.set("q", query);
  searchUrl.searchParams.set("limit", String(limit));
  searchUrl.searchParams.set("offset", String(offset));
  searchUrl.searchParams.set("rating", "pg-13");
  searchUrl.searchParams.set("lang", "pt");

  const fetchImpl = params.fetchImpl ?? globalThis.fetch;
  let response: Response;
  try {
    response = await fetchImpl(searchUrl.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(GIPHY_TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    throw new MediaError(
      "UPSTREAM_ERROR",
      isTimeout ? 504 : 502,
      isTimeout
        ? "A busca de GIFs demorou demais. Tente novamente."
        : "Não foi possível consultar o GIPHY agora."
    );
  }

  if (!response.ok) {
    // Nunca inclui apiKey nem corpo bruto do upstream no erro.
    throw new MediaError(
      "UPSTREAM_ERROR",
      502,
      `Não foi possível consultar o GIPHY (HTTP ${response.status}).`
    );
  }

  let rawJson: unknown;
  try {
    rawJson = await response.json();
  } catch {
    throw new MediaError(
      "UPSTREAM_ERROR",
      502,
      "Resposta inválida recebida do GIPHY."
    );
  }

  const parsedResponse = giphyApiResponseSchema.safeParse(rawJson);
  if (!parsedResponse.success) {
    throw new MediaError(
      "UPSTREAM_ERROR",
      502,
      "Formato inesperado retornado pelo GIPHY."
    );
  }

  const items: GiphyGifResult[] = [];
  for (const gif of parsedResponse.data.data) {
    const primary = gif.images.downsized_medium ?? gif.images.original;
    const preview = gif.images.fixed_width ?? primary;
    if (!primary || !preview) {
      continue;
    }
    if (!isAllowedGiphyUrl(primary.url) || !isAllowedGiphyUrl(preview.url)) {
      continue;
    }
    items.push({
      id: gif.id,
      title: gif.title.trim().slice(0, 140),
      previewUrl: preview.url,
      url: primary.url,
      width: parsePositiveDimension(primary.width),
      height: parsePositiveDimension(primary.height),
    });
  }

  return {
    items,
    offset: parsedResponse.data.pagination?.offset ?? offset,
    totalCount: parsedResponse.data.pagination?.total_count ?? items.length,
  };
}

export const registerGiphyAssetSchema = z
  .object({
    purpose: z.enum(["post", "comment"]),
    externalUrl: z
      .string()
      .trim()
      .refine((url) => isAllowedGiphyUrl(url), {
        message: "URL do GIF inválida. Use apenas links oficiais do GIPHY.",
      }),
    sizeBytes: z.number().int().nonnegative().optional(),
    width: z.number().int().positive().max(20_000).optional(),
    height: z.number().int().positive().max(20_000).optional(),
  })
  .superRefine((data, ctx) => {
    const size = data.sizeBytes ?? 0;
    const maxGif = UPLOAD_LIMITS[data.purpose].maxGifBytes;
    if (size > maxGif) {
      ctx.addIssue({
        code: "custom",
        path: ["sizeBytes"],
        message: "O GIF excede o limite de tamanho permitido.",
      });
    }
  });

export type RegisterGiphyAssetInput = z.input<typeof registerGiphyAssetSchema>;

export async function registerGiphyAsset(
  db: Database,
  userId: string,
  rawInput: RegisterGiphyAssetInput,
  now: Date = new Date()
): Promise<{
  mediaAssetId: string;
  externalUrl: string;
  purpose: "post" | "comment";
  mimeType: "image/gif";
}> {
  const parsed = registerGiphyAssetSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const isUrlIssue = firstIssue?.path[0] === "externalUrl";
    throw new MediaError(
      isUrlIssue ? "INVALID_URL" : "VALIDATION_ERROR",
      400,
      firstIssue?.message ?? "Dados do GIF inválidos."
    );
  }

  const mediaAssetId = crypto.randomUUID();
  const { purpose, externalUrl, sizeBytes, width, height } = parsed.data;

  await db.insert(mediaAssets).values({
    id: mediaAssetId,
    ownerUserId: userId,
    purpose,
    source: "giphy",
    postId: null,
    commentId: null,
    storageKey: null,
    externalUrl,
    mimeType: "image/gif",
    sizeBytes: sizeBytes ?? 0,
    width: width ?? null,
    height: height ?? null,
    sortOrder: 0,
    status: "pending",
    createdAt: now,
  });

  return {
    mediaAssetId,
    externalUrl,
    purpose,
    mimeType: "image/gif",
  };
}
