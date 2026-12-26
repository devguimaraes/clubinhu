import { eq } from "drizzle-orm";
import type { Database } from "@/db";
import type { AllowedImageMimeType } from "@/db/constants";
import { postLinkPreviews } from "@/db/schema";
import { detectImageMimeFromMagicBytes } from "@/modules/media";
import { CommunityError } from "./errors";

export const LINK_PREVIEW_TIMEOUT_MS = 3_000;
export const LINK_PREVIEW_MAX_REDIRECTS = 3;
export const LINK_PREVIEW_MAX_BYTES = 512 * 1024; // 512 KB
export const LINK_PREVIEW_IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
]);

const BLOCKED_HOSTNAME_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".home.arpa",
];

// Cloudflare Workers nao expoe pre-resolucao DNS crua antes do fetch().
// Risco residual documentado: DNS rebinding entre validacao e conexao permanece
// fora do controle direto do Worker e deve ser monitorado em producao.

function ipv4ToUint32(a: number, b: number, c: number, d: number): number {
  return (((a << 24) | (b << 16) | (c << 8) | d) >>> 0);
}

function isInIpv4Cidr(ip: number, base: number, prefixLen: number): boolean {
  const mask = prefixLen === 0 ? 0 : ((0xffffffff << (32 - prefixLen)) >>> 0);
  return (ip & mask) === (base & mask);
}

const BLOCKED_IPV4_CIDRS: readonly [number, number][] = [
  [ipv4ToUint32(0, 0, 0, 0), 8], // This network
  [ipv4ToUint32(10, 0, 0, 0), 8], // RFC 1918
  [ipv4ToUint32(100, 64, 0, 0), 10], // CGNAT RFC 6598
  [ipv4ToUint32(127, 0, 0, 0), 8], // Loopback
  [ipv4ToUint32(169, 254, 0, 0), 16], // Link-local & cloud metadata
  [ipv4ToUint32(172, 16, 0, 0), 12], // RFC 1918
  [ipv4ToUint32(192, 0, 0, 0), 24], // IETF protocol assignments
  [ipv4ToUint32(192, 0, 2, 0), 24], // TEST-NET-1
  [ipv4ToUint32(192, 168, 0, 0), 16], // RFC 1918
  [ipv4ToUint32(198, 18, 0, 0), 15], // Benchmarking
  [ipv4ToUint32(198, 51, 100, 0), 24], // TEST-NET-2
  [ipv4ToUint32(203, 0, 113, 0), 24], // TEST-NET-3
  [ipv4ToUint32(224, 0, 0, 0), 4], // Multicast
  [ipv4ToUint32(240, 0, 0, 0), 4], // Reserved & broadcast
];

function isBlockedIpv4(ip: number): boolean {
  return BLOCKED_IPV4_CIDRS.some(([base, prefix]) =>
    isInIpv4Cidr(ip, base, prefix)
  );
}

function parseIpv4Part(part: string): number | null {
  if (part.length === 0) {
    return null;
  }
  if (/^0[xX][0-9a-fA-F]+$/.test(part)) {
    const val = Number.parseInt(part.slice(2), 16);
    return Number.isSafeInteger(val) && val >= 0 ? val : null;
  }
  if (/^0[0-7]+$/.test(part)) {
    const val = Number.parseInt(part, 8);
    return Number.isSafeInteger(val) && val >= 0 ? val : null;
  }
  if (/^[0-9]+$/.test(part)) {
    const val = Number.parseInt(part, 10);
    return Number.isSafeInteger(val) && val >= 0 ? val : null;
  }
  return null;
}

// Interpreta IPv4 padrao e notacoes alternativas (decimal, octal, hex e inet_aton 1/2/3 partes).
function parseIpv4Like(hostname: string): number | null {
  const parts = hostname.split(".");
  if (parts.length < 1 || parts.length > 4) {
    return null;
  }

  const nums: number[] = [];
  for (const part of parts) {
    const parsed = parseIpv4Part(part);
    if (parsed === null) {
      return null;
    }
    nums.push(parsed);
  }

  if (nums.length === 1) {
    const n = nums[0];
    if (n === undefined || n > 0xffffffff) {
      return null;
    }
    return n >>> 0;
  }
  if (nums.length === 2) {
    const [a, b] = nums;
    if (a === undefined || b === undefined || a > 255 || b > 0xffffff) {
      return null;
    }
    return (((a << 24) | b) >>> 0);
  }
  if (nums.length === 3) {
    const [a, b, c] = nums;
    if (
      a === undefined ||
      b === undefined ||
      c === undefined ||
      a > 255 ||
      b > 255 ||
      c > 0xffff
    ) {
      return null;
    }
    return (((a << 24) | (b << 16) | c) >>> 0);
  }

  const [a, b, c, d] = nums;
  if (
    a === undefined ||
    b === undefined ||
    c === undefined ||
    d === undefined ||
    a > 255 ||
    b > 255 ||
    c > 255 ||
    d > 255
  ) {
    return null;
  }
  return ipv4ToUint32(a, b, c, d);
}

function parseIpv6Groups(rawIpv6: string): number[] | null {
  // Rejeita zone IDs (%) ou caracteres invalidos.
  if (rawIpv6.includes("%") || !/^[0-9a-fA-F:.]+$/.test(rawIpv6)) {
    return null;
  }

  let normalized = rawIpv6;
  const lastColon = normalized.lastIndexOf(":");
  if (normalized.includes(".")) {
    if (lastColon === -1) {
      return null;
    }
    const ipv4Tail = normalized.slice(lastColon + 1);
    const ipv4Int = parseIpv4Like(ipv4Tail);
    if (ipv4Int === null) {
      return null;
    }
    const high = (ipv4Int >>> 16) & 0xffff;
    const low = ipv4Int & 0xffff;
    normalized = `${normalized.slice(0, lastColon + 1)}${high.toString(16)}:${low.toString(16)}`;
  }

  const doubleColonParts = normalized.split("::");
  if (doubleColonParts.length > 2) {
    return null;
  }

  const parseSegmentList = (segment: string): number[] | null => {
    if (segment === "") {
      return [];
    }
    const parts = segment.split(":");
    const result: number[] = [];
    for (const part of parts) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(part)) {
        return null;
      }
      result.push(Number.parseInt(part, 16));
    }
    return result;
  };

  if (doubleColonParts.length === 1) {
    const groups = parseSegmentList(doubleColonParts[0] ?? "");
    return groups && groups.length === 8 ? groups : null;
  }

  const left = parseSegmentList(doubleColonParts[0] ?? "");
  const right = parseSegmentList(doubleColonParts[1] ?? "");
  if (!left || !right) {
    return null;
  }
  const missing = 8 - left.length - right.length;
  if (missing < 1) {
    return null;
  }
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function isBlockedIpv6(groups: readonly number[]): boolean {
  const [g0 = 0, g1 = 0, g2 = 0, g3 = 0, g4 = 0, g5 = 0, g6 = 0, g7 = 0] =
    groups;

  const allZeroPrefix =
    g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0;

  // ::/128 (unspecified) e ::1/128 (loopback)
  if (allZeroPrefix && g5 === 0 && g6 === 0 && (g7 === 0 || g7 === 1)) {
    return true;
  }

  // ::/96 (IPv4-compatible IPv6 depreciado)
  if (allZeroPrefix && g5 === 0) {
    return true;
  }

  // ::ffff:0:0/96 (IPv4-mapped IPv6, bloqueado integralmente)
  if (allZeroPrefix && g5 === 0xffff) {
    return true;
  }

  // 64:ff9b::/96 e 64:ff9b:1::/48 (NAT64)
  if (g0 === 0x0064 && g1 === 0xff9b) {
    return true;
  }

  // 100::/64 (discard)
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) {
    return true;
  }

  // 2001:db8::/32 (documentacao)
  if (g0 === 0x2001 && g1 === 0x0db8) {
    return true;
  }

  // 2002::/16 (6to4 pode embutir IPv4 privado)
  if (g0 === 0x2002) {
    return true;
  }

  // fc00::/7 (ULA privado)
  if ((g0 & 0xfe00) === 0xfc00) {
    return true;
  }

  // fe80::/10 (link-local)
  if ((g0 & 0xffc0) === 0xfe80) {
    return true;
  }

  // fec0::/10 (site-local depreciado)
  if ((g0 & 0xffc0) === 0xfec0) {
    return true;
  }

  // ff00::/8 (multicast)
  if ((g0 & 0xff00) === 0xff00) {
    return true;
  }

  return false;
}

function extractRawAuthorityHost(rawUrl: string): string | null {
  const match = /^https?:\/\/([^/?#]+)/i.exec(rawUrl.trim());
  if (!match?.[1]) {
    return null;
  }
  let authority = match[1];
  const atIndex = authority.lastIndexOf("@");
  if (atIndex !== -1) {
    authority = authority.slice(atIndex + 1);
  }
  if (authority.startsWith("[")) {
    const close = authority.indexOf("]");
    return close !== -1 ? authority.slice(0, close + 1) : authority;
  }
  const colonIndex = authority.indexOf(":");
  return colonIndex !== -1 ? authority.slice(0, colonIndex) : authority;
}

function assertSafeHostString(hostInput: string): void {
  const stripped = hostInput
    .replace(/^\[/, "")
    .replace(/\]$/, "")
    .replace(/\.+$/, "")
    .toLowerCase();

  if (stripped.length === 0 || stripped.includes("%")) {
    throw new CommunityError("SSRF_BLOCKED", 400, "Host de destino inválido.");
  }

  if (
    BLOCKED_HOSTNAMES.has(stripped) ||
    BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => stripped.endsWith(suffix))
  ) {
    throw new CommunityError(
      "SSRF_BLOCKED",
      400,
      "Endereço interno não é permitido."
    );
  }

  if (stripped.includes(":")) {
    const groups = parseIpv6Groups(stripped);
    if (!groups || isBlockedIpv6(groups)) {
      throw new CommunityError(
        "SSRF_BLOCKED",
        400,
        "Endereço IPv6 não permitido."
      );
    }
    return;
  }

  const ipv4Int = parseIpv4Like(stripped);
  if (ipv4Int !== null) {
    if (isBlockedIpv4(ipv4Int)) {
      throw new CommunityError(
        "SSRF_BLOCKED",
        400,
        "Endereço IPv4 privado ou reservado não é permitido."
      );
    }
    return;
  }

  // Rejeita hostnames cuja forma lembra notacao IP numerica/hex/octal invalida ou overflow.
  if (
    stripped
      .split(".")
      .every(
        (label) =>
          /^[0-9]+$/.test(label) ||
          /^0[xX][0-9a-fA-F]+$/.test(label) ||
          /^0[0-7]+$/.test(label)
      )
  ) {
    throw new CommunityError(
      "SSRF_BLOCKED",
      400,
      "Endereço numérico não permitido."
    );
  }
}

export function assertSafeExternalUrl(rawUrl: string): URL {
  if (!rawUrl || rawUrl.length > 2000) {
    throw new CommunityError("SSRF_BLOCKED", 400, "URL externa inválida.");
  }
  if (/[\u0000-\u001f\u007f\\]/.test(rawUrl)) {
    throw new CommunityError(
      "SSRF_BLOCKED",
      400,
      "URL contém caracteres não permitidos."
    );
  }

  const rawHost = extractRawAuthorityHost(rawUrl);
  if (rawHost) {
    assertSafeHostString(rawHost);
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new CommunityError("SSRF_BLOCKED", 400, "URL externa malformada.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new CommunityError(
      "SSRF_BLOCKED",
      400,
      "Apenas links http:// e https:// são permitidos."
    );
  }

  if (parsed.username !== "" || parsed.password !== "") {
    throw new CommunityError(
      "SSRF_BLOCKED",
      400,
      "Links com credenciais embutidas não são permitidos."
    );
  }

  const allowedPort =
    parsed.port === "" ||
    (parsed.protocol === "http:" && parsed.port === "80") ||
    (parsed.protocol === "https:" && parsed.port === "443");
  if (!allowedPort) {
    throw new CommunityError(
      "SSRF_BLOCKED",
      400,
      "Apenas portas padrão (80 e 443) são permitidas."
    );
  }

  assertSafeHostString(parsed.hostname);
  return parsed;
}

export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    assertSafeExternalUrl(rawUrl);
    return true;
  } catch {
    return false;
  }
}

export interface LinkPreviewData {
  url: string;
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  siteName: string | null;
}

export interface FetchLinkPreviewOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxRedirects?: number;
  maxBytes?: number;
}

function decodeHtmlEntities(input: string): string {
  return input.replaceAll(
    /&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos|nbsp);/g,
    (match, entity: string) => {
      switch (entity) {
        case "amp":
          return "&";
        case "lt":
          return "<";
        case "gt":
          return ">";
        case "quot":
          return '"';
        case "apos":
          return "'";
        case "nbsp":
          return " ";
        default: {
          if (entity.startsWith("#x")) {
            const codePoint = Number.parseInt(entity.slice(2), 16);
            return Number.isInteger(codePoint) &&
              codePoint >= 0x20 &&
              codePoint <= 0x10ffff
              ? String.fromCodePoint(codePoint)
              : match;
          }
          if (entity.startsWith("#")) {
            const codePoint = Number.parseInt(entity.slice(1), 10);
            return Number.isInteger(codePoint) &&
              codePoint >= 0x20 &&
              codePoint <= 0x10ffff
              ? String.fromCodePoint(codePoint)
              : match;
          }
          return match;
        }
      }
    }
  );
}

function sanitizePlainText(
  raw: string | null | undefined,
  maxLength: number
): string | null {
  if (!raw) {
    return null;
  }
  const decoded = decodeHtmlEntities(raw);
  const withoutTags = decoded
    .replaceAll(/<[^>]*>/g, " ")
    .replaceAll(/[\u0000-\u001f\u007f]/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();
  if (withoutTags.length === 0) {
    return null;
  }
  return withoutTags.slice(0, maxLength);
}

function parseTagAttributes(tagContent: string): Map<string, string> {
  const attrs = new Map<string, string>();
  const attrPattern =
    /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match = attrPattern.exec(tagContent);
  while (match !== null) {
    const key = match[1]?.toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? "";
    if (key) {
      attrs.set(key, val);
    }
    match = attrPattern.exec(tagContent);
  }
  return attrs;
}

function extractOpenGraphFromHtml(
  html: string,
  baseUrl: URL
): LinkPreviewData {
  const metaValues = new Map<string, string>();
  const metaPattern = /<meta\b([^>]*?)>/gi;
  let metaMatch = metaPattern.exec(html);
  while (metaMatch !== null) {
    const attrs = parseTagAttributes(metaMatch[1] ?? "");
    const key = (attrs.get("property") ?? attrs.get("name"))?.toLowerCase();
    const content = attrs.get("content");
    if (key && content && !metaValues.has(key)) {
      metaValues.set(key, content);
    }
    metaMatch = metaPattern.exec(html);
  }

  let fallbackTitle: string | null = null;
  const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (titleMatch?.[1]) {
    fallbackTitle = titleMatch[1];
  }

  const title = sanitizePlainText(
    metaValues.get("og:title") ?? fallbackTitle,
    200
  );
  const description = sanitizePlainText(
    metaValues.get("og:description") ?? metaValues.get("description"),
    400
  );
  const siteName = sanitizePlainText(metaValues.get("og:site_name"), 100);

  let imageUrl: string | null = null;
  const rawImage = metaValues.get("og:image")?.trim();
  if (rawImage) {
    try {
      const resolvedImage = new URL(
        decodeHtmlEntities(rawImage),
        baseUrl
      );
      const safeImage = assertSafeExternalUrl(resolvedImage.toString());
      imageUrl = safeImage.toString().slice(0, 1000);
    } catch {
      imageUrl = null;
    }
  }

  return {
    url: baseUrl.toString().slice(0, 1000),
    title,
    description,
    imageUrl,
    siteName,
  };
}

/** Le no maximo `maxBytes`; `truncated` diz se sobrou conteudo. */
async function readUpTo(
  response: Response,
  maxBytes: number
): Promise<{ bytes: Uint8Array<ArrayBuffer>; truncated: boolean }> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  let truncated = false;
  const reader = response.body?.getReader();

  while (reader) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    const chunk = value.subarray(0, maxBytes - size);
    chunks.push(chunk);
    size += chunk.byteLength;
    if (chunk.byteLength < value.byteLength) {
      truncated = true;
      await reader.cancel().catch(() => undefined);
      break;
    }
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes, truncated };
}

function isHtmlContentType(headerValue: string | null): boolean {
  if (!headerValue) {
    return false;
  }
  const mediaType = headerValue.split(";", 1)[0]?.trim().toLowerCase();
  return mediaType === "text/html";
}

/** Busca fora do site: cada redirecionamento passa de novo pela checagem. */
async function fetchExternal(
  rawUrl: string,
  accept: string,
  options: FetchLinkPreviewOptions
): Promise<{ response: Response; url: URL } | null> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? LINK_PREVIEW_TIMEOUT_MS;
  const maxRedirects = options.maxRedirects ?? LINK_PREVIEW_MAX_REDIRECTS;

  let currentUrl = assertSafeExternalUrl(rawUrl);

  for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
    const response = await fetchImpl(currentUrl.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Accept: accept,
        "User-Agent": "ClubinhuLinkPreview/1.0",
      },
    });

    if (REDIRECT_STATUSES.has(response.status)) {
      await response.body?.cancel().catch(() => undefined);
      if (redirects >= maxRedirects) {
        throw new CommunityError(
          "PREVIEW_FAILED",
          400,
          "Número máximo de redirecionamentos excedido."
        );
      }
      const location = response.headers.get("Location");
      if (!location) {
        return null;
      }
      const nextUrl = new URL(location, currentUrl);
      currentUrl = assertSafeExternalUrl(nextUrl.toString());
      continue;
    }

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return null;
    }
    return { response, url: currentUrl };
  }

  return null;
}

export async function fetchLinkPreview(
  rawUrl: string,
  options: FetchLinkPreviewOptions = {}
): Promise<LinkPreviewData | null> {
  const found = await fetchExternal(rawUrl, "text/html", options);
  if (!found) {
    return null;
  }
  const { response, url } = found;
  if (!isHtmlContentType(response.headers.get("Content-Type"))) {
    await response.body?.cancel().catch(() => undefined);
    return null;
  }

  // Titulo e imagem vem no comeco: pagina pesada tambem tem previa.
  const { bytes } = await readUpTo(
    response,
    options.maxBytes ?? LINK_PREVIEW_MAX_BYTES
  );
  const html = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  const preview = extractOpenGraphFromHtml(html, url);
  if (!preview.title && !preview.description && !preview.imageUrl) {
    return null;
  }
  return preview;
}

export interface LinkPreviewImage {
  bytes: Uint8Array<ArrayBuffer>;
  mimeType: AllowedImageMimeType;
}

/**
 * A foto da previa passa pelo site: o CSP segue fechado e o site de fora nao
 * ve o IP do Member. O endereco vem do banco, nunca de quem pede.
 */
export async function getPostLinkPreviewImage(
  db: Database,
  postId: string,
  options: FetchLinkPreviewOptions = {}
): Promise<LinkPreviewImage | null> {
  const [row] = await db
    .select({ imageUrl: postLinkPreviews.imageUrl })
    .from(postLinkPreviews)
    .where(eq(postLinkPreviews.postId, postId))
    .limit(1);
  if (!row?.imageUrl) {
    return null;
  }
  try {
    const found = await fetchExternal(
      row.imageUrl,
      "image/webp,image/png,image/jpeg,image/gif",
      options
    );
    if (!found) {
      return null;
    }
    const { bytes, truncated } = await readUpTo(
      found.response,
      options.maxBytes ?? LINK_PREVIEW_IMAGE_MAX_BYTES
    );
    // O tipo sai do conteudo, nao do cabecalho de fora. SVG nao passa.
    const mimeType = detectImageMimeFromMagicBytes(bytes);
    return mimeType && !truncated ? { bytes, mimeType } : null;
  } catch {
    // Site fora do ar, lento ou bloqueado: a previa fica sem foto.
    return null;
  }
}

export async function persistPostLinkPreview(
  db: Database,
  postId: string,
  rawUrl: string,
  options: FetchLinkPreviewOptions = {},
  now: Date = new Date()
): Promise<typeof postLinkPreviews.$inferSelect | null> {
  try {
    const preview = await fetchLinkPreview(rawUrl, options);
    if (!preview) {
      return null;
    }
    const [saved] = await db
      .insert(postLinkPreviews)
      .values({
        id: crypto.randomUUID(),
        postId,
        url: preview.url,
        title: preview.title,
        description: preview.description,
        imageUrl: preview.imageUrl,
        siteName: preview.siteName,
        fetchedAt: now,
      })
      .onConflictDoUpdate({
        target: postLinkPreviews.postId,
        set: {
          url: preview.url,
          title: preview.title,
          description: preview.description,
          imageUrl: preview.imageUrl,
          siteName: preview.siteName,
          fetchedAt: now,
        },
      })
      .returning();

    return saved ?? null;
  } catch {
    // Best-effort: falha de preview nunca bloqueia a publicacao do Post.
    return null;
  }
}
