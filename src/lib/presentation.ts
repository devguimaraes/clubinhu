import { and, eq, inArray } from "drizzle-orm";
import type {
  AllowedImageMimeType,
  MediaSource,
  ProfileNiche,
  Segment,
} from "@/db/constants";
import { mediaAssets } from "@/db/schema";
import type { MentionRef } from "@/lib/mentions";
import { RateLimitError } from "@/lib/rate-limit";
import type { RuntimeContext } from "@/lib/runtime";
import {
  CommunityError,
  type CommentTreeNode,
  type PostLinkPreviewItem,
  type PostMediaItem,
  type PostView,
  type ProjectFields,
} from "@/modules/community";
import { GoalError } from "@/modules/goals";
import { IdentityError, type PublicProfile } from "@/modules/identity";
import { LiveError } from "@/modules/lives";
import { getSignedMediaReadUrls, MediaError } from "@/modules/media";
import { MessageError } from "@/modules/messages";
import { ModerationError } from "@/modules/moderation";
import { WordGameError } from "@/modules/word-game";

export interface ClientMediaItem {
  id: string;
  source: MediaSource;
  url: string;
  mimeType: AllowedImageMimeType;
  width: number | null;
  height: number | null;
  sortOrder: number;
}

export interface ClientAuthorSummary {
  handle: string | null;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface ClientPostView {
  id: string;
  authorId: string;
  author: ClientAuthorSummary & { niche: ProfileNiche | null };
  topic: {
    id: string;
    slug: string;
    name: string;
  };
  segment: Segment | null;
  /** Preenchido quando o Post e um projeto da Vitrine. */
  project: ProjectFields | null;
  body: string;
  mentions: MentionRef[];
  allowExternalShare: boolean;
  pinnedAt: string | null;
  editedAt: string | null;
  createdAt: string;
  updatedAt: string;
  media: ClientMediaItem[];
  linkPreview: Omit<PostLinkPreviewItem, "fetchedAt"> | null;
  likeCount: number;
  commentCount: number;
  likedByViewer: boolean;
  savedByViewer: boolean;
}

export interface ClientCommentNode {
  id: string;
  postId: string;
  authorId: string | null;
  author: ClientAuthorSummary | null;
  parentCommentId: string | null;
  rootCommentId: string | null;
  depth: number;
  body: string;
  mentions: MentionRef[];
  isDeleted: boolean;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  media: ClientMediaItem | null;
  likeCount: number;
  likedByViewer: boolean;
  replies: ClientCommentNode[];
}

export interface ClientProfileView extends Omit<PublicProfile, "createdAt" | "updatedAt"> {
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export function isSafeHttpUrl(raw: string | null | undefined): raw is string {
  if (!raw) {
    return false;
  }
  try {
    const parsed = new URL(raw);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.username === "" &&
      parsed.password === ""
    );
  } catch {
    return false;
  }
}

export function getActionErrorMessage(
  error: unknown,
  fallback = "Não foi possível concluir a ação agora."
): string {
  if (
    error instanceof IdentityError ||
    error instanceof CommunityError ||
    error instanceof GoalError ||
    error instanceof LiveError ||
    error instanceof MediaError ||
    error instanceof MessageError ||
    error instanceof ModerationError ||
    error instanceof RateLimitError ||
    error instanceof WordGameError
  ) {
    return error.message;
  }
  return fallback;
}

export function getInitials(name: string | null | undefined): string {
  if (!name) {
    return "C";
  }
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "C";
  }
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function formatShortDate(date: Date | string): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(value);
}

/** Mes e ano da carteirinha, como "dez 2026". */
export function formatMonthYear(date: Date | string): string {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).formatToParts(typeof date === "string" ? new Date(date) : date);
  const read = (type: "month" | "year") =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${read("month").replace(".", "")} ${read("year")}`;
}

export function formatDateTime(date: Date | string): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(value);
}

export async function resolveAvatarUrls(
  runtime: Pick<RuntimeContext, "db" | "mediaStorage">,
  avatarMediaIds: readonly (string | null | undefined)[]
): Promise<Map<string, string>> {
  const uniqueIds = Array.from(
    new Set(avatarMediaIds.filter((id): id is string => Boolean(id)))
  );
  const urlMap = new Map<string, string>();
  if (uniqueIds.length === 0) {
    return urlMap;
  }

  const rows = await runtime.db
    .select({
      id: mediaAssets.id,
      source: mediaAssets.source,
      status: mediaAssets.status,
      storageKey: mediaAssets.storageKey,
      externalUrl: mediaAssets.externalUrl,
    })
    .from(mediaAssets)
    .where(
      and(
        inArray(mediaAssets.id, uniqueIds),
        eq(mediaAssets.status, "attached")
      )
    );

  const r2Refs = rows.filter((row) => row.source === "r2" && row.storageKey);
  if (r2Refs.length > 0) {
    try {
      const signed = await getSignedMediaReadUrls(runtime.mediaStorage, r2Refs);
      for (const [id, entry] of Object.entries(signed)) {
        urlMap.set(id, entry.url);
      }
    } catch {
      // Sem credenciais R2 de leitura em dev minimo, omite avatar assinado sem quebrar SSR.
    }
  }

  for (const row of rows) {
    if (row.source === "giphy" && isSafeHttpUrl(row.externalUrl)) {
      urlMap.set(row.id, row.externalUrl);
    }
  }

  return urlMap;
}

async function signPostMediaItems(
  runtime: Pick<RuntimeContext, "mediaStorage">,
  items: readonly PostMediaItem[]
): Promise<Map<string, string>> {
  const urlMap = new Map<string, string>();
  const r2Items = items.filter(
    (item) => item.source === "r2" && item.status === "attached" && item.storageKey
  );
  if (r2Items.length > 0) {
    try {
      const signed = await getSignedMediaReadUrls(runtime.mediaStorage, r2Items);
      for (const [id, entry] of Object.entries(signed)) {
        urlMap.set(id, entry.url);
      }
    } catch {
      // Sem credenciais R2 de leitura, mantem posts acessiveis sem URL assinada interna.
    }
  }
  for (const item of items) {
    if (item.source === "giphy" && isSafeHttpUrl(item.externalUrl)) {
      urlMap.set(item.id, item.externalUrl);
    }
  }
  return urlMap;
}

function mapMediaItem(
  item: PostMediaItem,
  urlMap: ReadonlyMap<string, string>
): ClientMediaItem | null {
  const resolvedUrl = urlMap.get(item.id);
  if (!resolvedUrl || !isSafeHttpUrl(resolvedUrl)) {
    return null;
  }
  // Nunca serializa storageKey interno ao cliente.
  return {
    id: item.id,
    source: item.source,
    url: resolvedUrl,
    mimeType: item.mimeType,
    width: item.width,
    height: item.height,
    sortOrder: item.sortOrder,
  };
}

export async function serializePostsForClient(
  runtime: Pick<RuntimeContext, "db" | "mediaStorage">,
  posts: readonly PostView[]
): Promise<ClientPostView[]> {
  if (posts.length === 0) {
    return [];
  }

  const allMedia = posts.flatMap((post) => post.media);
  const avatarIds = posts.map((post) => post.author.avatarMediaId);

  const [mediaUrlMap, avatarUrlMap] = await Promise.all([
    signPostMediaItems(runtime, allMedia),
    resolveAvatarUrls(runtime, avatarIds),
  ]);

  return posts.map((post) => {
    let safeLinkPreview: ClientPostView["linkPreview"] = null;
    if (post.linkPreview && isSafeHttpUrl(post.linkPreview.url)) {
      const { fetchedAt, imageUrl, ...preview } = post.linkPreview;
      safeLinkPreview = {
        ...preview,
        // Trocar o link muda a versao, e o navegador busca a foto nova.
        imageUrl: isSafeHttpUrl(imageUrl)
          ? `/api/previa/${post.id}?v=${fetchedAt.getTime()}`
          : null,
      };
    }

    return {
      id: post.id,
      authorId: post.authorId,
      author: {
        handle: post.author.handle,
        displayName: post.author.displayName,
        niche: post.author.niche,
        avatarUrl: post.author.avatarMediaId
          ? (avatarUrlMap.get(post.author.avatarMediaId) ?? null)
          : null,
      },
      topic: post.topic,
      segment: post.segment,
      project: post.project,
      body: post.body,
      mentions: post.mentions,
      allowExternalShare: post.allowExternalShare,
      pinnedAt: post.pinnedAt ? post.pinnedAt.toISOString() : null,
      editedAt: post.editedAt ? post.editedAt.toISOString() : null,
      createdAt: post.createdAt.toISOString(),
      updatedAt: post.updatedAt.toISOString(),
      media: post.media
        .map((item) => mapMediaItem(item, mediaUrlMap))
        .filter((item): item is ClientMediaItem => item !== null),
      linkPreview: safeLinkPreview,
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      likedByViewer: post.likedByViewer,
      savedByViewer: post.savedByViewer,
    };
  });
}

function collectCommentRefs(
  nodes: readonly CommentTreeNode[],
  mediaAcc: PostMediaItem[],
  avatarIdsAcc: (string | null | undefined)[]
): void {
  for (const node of nodes) {
    if (node.media) {
      mediaAcc.push(node.media);
    }
    if (node.author?.avatarMediaId) {
      avatarIdsAcc.push(node.author.avatarMediaId);
    }
    if (node.replies.length > 0) {
      collectCommentRefs(node.replies, mediaAcc, avatarIdsAcc);
    }
  }
}

function mapCommentNode(
  node: CommentTreeNode,
  mediaUrlMap: ReadonlyMap<string, string>,
  avatarUrlMap: ReadonlyMap<string, string>
): ClientCommentNode {
  return {
    id: node.id,
    postId: node.postId,
    authorId: node.authorId,
    author: node.author
      ? {
          handle: node.author.handle,
          displayName: node.author.displayName,
          avatarUrl: node.author.avatarMediaId
            ? (avatarUrlMap.get(node.author.avatarMediaId) ?? null)
            : null,
        }
      : null,
    parentCommentId: node.parentCommentId,
    rootCommentId: node.rootCommentId,
    depth: node.depth,
    body: node.body,
    mentions: node.mentions,
    isDeleted: node.isDeleted,
    editedAt: node.editedAt ? node.editedAt.toISOString() : null,
    deletedAt: node.deletedAt ? node.deletedAt.toISOString() : null,
    createdAt: node.createdAt.toISOString(),
    updatedAt: node.updatedAt.toISOString(),
    media: node.media ? mapMediaItem(node.media, mediaUrlMap) : null,
    likeCount: node.likeCount,
    likedByViewer: node.likedByViewer,
    replies: node.replies.map((reply) =>
      mapCommentNode(reply, mediaUrlMap, avatarUrlMap)
    ),
  };
}

export async function serializeCommentTreeForClient(
  runtime: Pick<RuntimeContext, "db" | "mediaStorage">,
  nodes: readonly CommentTreeNode[]
): Promise<ClientCommentNode[]> {
  if (nodes.length === 0) {
    return [];
  }

  const allMedia: PostMediaItem[] = [];
  const avatarIds: (string | null | undefined)[] = [];
  collectCommentRefs(nodes, allMedia, avatarIds);

  const [mediaUrlMap, avatarUrlMap] = await Promise.all([
    signPostMediaItems(runtime, allMedia),
    resolveAvatarUrls(runtime, avatarIds),
  ]);

  return nodes.map((node) => mapCommentNode(node, mediaUrlMap, avatarUrlMap));
}

export async function serializeProfilesForClient(
  runtime: Pick<RuntimeContext, "db" | "mediaStorage">,
  profilesList: readonly PublicProfile[]
): Promise<ClientProfileView[]> {
  if (profilesList.length === 0) {
    return [];
  }

  const avatarUrlMap = await resolveAvatarUrls(
    runtime,
    profilesList.map((profile) => profile.avatarMediaId)
  );

  return profilesList.map((profile) => ({
    userId: profile.userId,
    handle: profile.handle,
    displayName: profile.displayName,
    bio: profile.bio,
    niche: profile.niche,
    segments: profile.segments,
    avatarMediaId: profile.avatarMediaId,
    avatarUrl: profile.avatarMediaId
      ? (avatarUrlMap.get(profile.avatarMediaId) ?? null)
      : null,
    instagramUrl: isSafeHttpUrl(profile.instagramUrl)
      ? profile.instagramUrl
      : null,
    tiktokUrl: isSafeHttpUrl(profile.tiktokUrl) ? profile.tiktokUrl : null,
    youtubeUrl: isSafeHttpUrl(profile.youtubeUrl) ? profile.youtubeUrl : null,
    linkedinUrl: isSafeHttpUrl(profile.linkedinUrl)
      ? profile.linkedinUrl
      : null,
    websiteUrl: isSafeHttpUrl(profile.websiteUrl) ? profile.websiteUrl : null,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  }));
}
