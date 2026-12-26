import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { z } from "zod";
import type { Database } from "@/db";
import {
  type AllowedImageMimeType,
  type MediaSource,
  type MediaStatus,
  type ProfileNiche,
  PROJECT_TITLE_MAX,
  PROJECT_TOPIC_SLUG,
  type Segment,
  SEGMENTS,
  UPLOAD_LIMITS,
} from "@/db/constants";
import {
  comments,
  likes,
  mediaAssets,
  postLinkPreviews,
  posts,
  profiles,
  projects,
  savedPosts,
  topics,
} from "@/db/schema";
import { extractFirstHttpUrl } from "@/lib/links";
import type { MentionRef } from "@/lib/mentions";
import type { MediaStorage } from "@/lib/seams/media-storage";
import { MediaError } from "@/modules/media/errors";
import { verifyUploadedR2Asset } from "@/modules/media/validation";
import { CommunityError } from "./errors";
import { loadPostMentions, mentionStatements } from "./mentions";
import {
  type FetchLinkPreviewOptions,
  isSafeExternalUrl,
  persistPostLinkPreview,
} from "./link-preview";
import type { CommunityActor } from "./topics";

/** O que um Project tem a mais que um Post. */
export const projectFieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Dê um nome ao projeto.")
    .max(
      PROJECT_TITLE_MAX,
      `O nome pode ter no máximo ${PROJECT_TITLE_MAX} caracteres.`
    ),
  url: z
    .string()
    .trim()
    .max(500, "O link pode ter no máximo 500 caracteres.")
    // Quase ninguem digita o https://.
    .transform((value) =>
      value === "" || /^[a-z][a-z0-9+.-]*:/i.test(value)
        ? value || null
        : `https://${value}`
    )
    .refine((value) => value === null || isSafeExternalUrl(value), {
      message: "Confira o link do projeto.",
    })
    .nullable()
    .default(null),
  inProgress: z.boolean().default(false),
});

export type ProjectFields = z.output<typeof projectFieldsSchema>;

const mediaAssetIdsSchema = z
  .array(z.string().uuid("Identificador de mídia inválido."))
  .max(
    UPLOAD_LIMITS.post.maxFiles,
    `Você pode anexar no máximo ${UPLOAD_LIMITS.post.maxFiles} arquivos por publicação.`
  )
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "Não é permitido anexar o mesmo arquivo duas vezes.",
  });

const PROJECT_WITHOUT_BODY = "Conte o que foi feito no projeto.";

export const createPostInputSchema = z
  .object({
    /** Um Project nao escolhe: vai sempre para o mesmo Topic. */
    topicId: z
      .string()
      .trim()
      .min(1, "Escolha um tópico para publicar.")
      .optional(),
    body: z
      .string()
      .trim()
      .max(5000, "A publicação pode ter no máximo 5.000 caracteres.")
      .default(""),
    mediaAssetIds: mediaAssetIdsSchema.default([]),
    segment: z.enum(SEGMENTS).nullable().default(null),
    allowExternalShare: z.boolean().default(false),
    project: projectFieldsSchema.nullable().default(null),
  })
  .superRefine((data, ctx) => {
    if (data.project) {
      if (data.body.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["body"],
          message: PROJECT_WITHOUT_BODY,
        });
      }
      return;
    }
    if (!data.topicId) {
      ctx.addIssue({
        code: "custom",
        path: ["topicId"],
        message: "Escolha um tópico para publicar.",
      });
    }
    if (data.body.length === 0 && data.mediaAssetIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: "Escreva um texto ou adicione uma mídia para publicar.",
      });
    }
  });

export type CreatePostInput = z.input<typeof createPostInputSchema>;

export const updatePostInputSchema = z.object({
  body: z
    .string()
    .trim()
    .max(5000, "A publicação pode ter no máximo 5.000 caracteres."),
  /** So para quem ja e Project; um Post comum nao vira Project depois. */
  project: projectFieldsSchema.optional(),
  /** A lista final, na ordem. Ausente, as imagens ficam como estao. */
  mediaAssetIds: mediaAssetIdsSchema.optional(),
});

export type UpdatePostInput = z.input<typeof updatePostInputSchema>;

export const feedCursorSchema = z.object({
  p: z.boolean(),
  t: z.number().int().nonnegative(),
  i: z.string().min(1).max(128),
  /** Total de comentarios, so na ordem `commented`. */
  c: z.number().int().nonnegative().optional(),
});

type FeedCursor = z.infer<typeof feedCursorSchema>;

export const FEED_SORTS = ["recent", "commented"] as const;
export type FeedSort = (typeof FEED_SORTS)[number];

export const listFeedParamsSchema = z.object({
  topicSlug: z.string().trim().min(1).max(60).optional(),
  segment: z.enum(SEGMENTS).optional(),
  sort: z.enum(FEED_SORTS).default("recent"),
  limit: z.number().int().min(1).max(50).default(20),
  cursor: z.string().trim().min(1).max(512).optional(),
});

export type ListFeedParams = z.input<typeof listFeedParamsSchema>;

export const searchPostsParamsSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, "Digite um termo para buscar.")
    .max(200, "A busca pode ter no máximo 200 caracteres."),
  topicSlug: z.string().trim().min(1).max(60).optional(),
  limit: z.number().int().min(1).max(50).default(20),
  offset: z.number().int().min(0).max(500).default(0),
});

export type SearchPostsParams = z.input<typeof searchPostsParamsSchema>;

export interface PostMediaItem {
  id: string;
  source: MediaSource;
  status: MediaStatus;
  storageKey: string | null;
  externalUrl: string | null;
  mimeType: AllowedImageMimeType;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  sortOrder: number;
}

export interface PostLinkPreviewItem {
  url: string;
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  siteName: string | null;
  fetchedAt: Date;
}

export interface PostView {
  id: string;
  authorId: string;
  author: {
    handle: string | null;
    displayName: string | null;
    avatarMediaId: string | null;
    niche: ProfileNiche | null;
  };
  topic: {
    id: string;
    slug: string;
    name: string;
  };
  /** Mercado de que o Post trata, quando o autor marcou. */
  segment: Segment | null;
  /** Preenchido quando o Post e um Project. */
  project: ProjectFields | null;
  body: string;
  mentions: MentionRef[];
  /** O autor liberou o texto para fora do Club. */
  allowExternalShare: boolean;
  pinnedAt: Date | null;
  editedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  media: PostMediaItem[];
  linkPreview: PostLinkPreviewItem | null;
  likeCount: number;
  commentCount: number;
  likedByViewer: boolean;
  savedByViewer: boolean;
}

export interface FeedPage {
  items: PostView[];
  nextCursor: string | null;
}

export interface CreatePostOptions {
  now?: Date;
  mediaStorage?: MediaStorage;
  extractLinkPreview?: boolean;
  linkPreviewOptions?: FetchLinkPreviewOptions;
}

const FTS_RESERVED_KEYWORDS = new Set(["AND", "OR", "NOT", "NEAR"]);

// Sanitiza a query para evitar erro de sintaxe ou injecao de operadores no SQLite FTS5.
export function sanitizeFtsQuery(raw: string): string | null {
  const cleaned = raw.replaceAll(/[\u0000-\u001f\u007f]/g, " ");
  const matches = cleaned.match(/[\p{L}\p{N}]+/gu);
  if (!matches || matches.length === 0) {
    return null;
  }

  const seen = new Set<string>();
  const tokens: string[] = [];

  for (const rawToken of matches) {
    const upper = rawToken.toUpperCase();
    if (FTS_RESERVED_KEYWORDS.has(upper)) {
      continue;
    }
    const lower = rawToken.toLowerCase();
    if (seen.has(lower)) {
      continue;
    }
    seen.add(lower);
    tokens.push(`"${lower}"*`);
    if (tokens.length >= 8) {
      break;
    }
  }

  return tokens.length > 0 ? tokens.join(" ") : null;
}

function encodeFeedCursor(payload: FeedCursor): string {
  const json = JSON.stringify(payload);
  return btoa(json)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function decodeFeedCursor(raw: string): FeedCursor {
  try {
    const base64 = raw.replaceAll("-", "+").replaceAll("_", "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const json = atob(padded);
    const parsed = feedCursorSchema.safeParse(JSON.parse(json));
    if (!parsed.success) {
      throw new Error("Invalid cursor shape");
    }
    return parsed.data;
  } catch {
    throw new CommunityError(
      "VALIDATION_ERROR",
      400,
      "Cursor de paginação inválido."
    );
  }
}

export const AUTHOR_NOT_SUSPENDED_SQL = sql`NOT EXISTS (
  SELECT 1
  FROM suspensions s
  WHERE s.user_id = ${posts.authorId}
    AND s.active = 1
)`;

// Nome completo: na consulta de uma tabela so, o Drizzle escreve a coluna sem a tabela.
const COMMENT_COUNT_SQL = sql<number>`(
  SELECT count(*)
  FROM comments c
  WHERE c.post_id = "posts"."id"
    AND c.deleted_at IS NULL
)`;

export async function hydratePosts(
  db: Database,
  postIds: readonly string[],
  viewerUserId?: string
): Promise<PostView[]> {
  if (postIds.length === 0) {
    return [];
  }

  const idList = [...postIds];

  const [baseRows, mediaRows, previewRows, likeCountRows, commentCountRows, viewerLikeRows, viewerSavedRows, mentionsByPost] =
    await Promise.all([
      db
        .select({
          id: posts.id,
          authorId: posts.authorId,
          authorHandle: profiles.handle,
          authorDisplayName: profiles.displayName,
          authorAvatarMediaId: profiles.avatarMediaId,
          authorNiche: profiles.niche,
          topicId: topics.id,
          topicSlug: topics.slug,
          topicName: topics.name,
          segment: posts.segment,
          body: posts.body,
          allowExternalShare: posts.allowExternalShare,
          pinnedAt: posts.pinnedAt,
          editedAt: posts.editedAt,
          createdAt: posts.createdAt,
          updatedAt: posts.updatedAt,
          project: {
            title: projects.title,
            url: projects.url,
            inProgress: projects.inProgress,
          },
        })
        .from(posts)
        .innerJoin(topics, eq(topics.id, posts.topicId))
        .leftJoin(projects, eq(projects.postId, posts.id))
        .leftJoin(profiles, eq(profiles.userId, posts.authorId))
        .where(
          and(
            inArray(posts.id, idList),
            // O `+` tira este filtro da escolha do indice: vai direto pelos ids.
        sql`+${posts.deletedAt} IS NULL`,
            AUTHOR_NOT_SUSPENDED_SQL
          )
        ),
      db
        .select({
          id: mediaAssets.id,
          postId: mediaAssets.postId,
          source: mediaAssets.source,
          status: mediaAssets.status,
          storageKey: mediaAssets.storageKey,
          externalUrl: mediaAssets.externalUrl,
          mimeType: mediaAssets.mimeType,
          sizeBytes: mediaAssets.sizeBytes,
          width: mediaAssets.width,
          height: mediaAssets.height,
          sortOrder: mediaAssets.sortOrder,
        })
        .from(mediaAssets)
        .where(
          and(
            inArray(mediaAssets.postId, idList),
            eq(mediaAssets.status, "attached")
          )
        )
        .orderBy(asc(mediaAssets.sortOrder)),
      db
        .select()
        .from(postLinkPreviews)
        .where(inArray(postLinkPreviews.postId, idList)),
      db
        .select({
          targetId: likes.targetId,
          count: sql<number>`count(*)`,
        })
        .from(likes)
        .where(
          and(eq(likes.targetType, "post"), inArray(likes.targetId, idList))
        )
        .groupBy(likes.targetId),
      db
        .select({
          postId: comments.postId,
          count: sql<number>`count(*)`,
        })
        .from(comments)
        .where(and(inArray(comments.postId, idList), isNull(comments.deletedAt)))
        .groupBy(comments.postId),
      viewerUserId
        ? db
            .select({ targetId: likes.targetId })
            .from(likes)
            .where(
              and(
                eq(likes.userId, viewerUserId),
                eq(likes.targetType, "post"),
                inArray(likes.targetId, idList)
              )
            )
        : Promise.resolve([]),
      viewerUserId
        ? db
            .select({ postId: savedPosts.postId })
            .from(savedPosts)
            .where(
              and(
                eq(savedPosts.userId, viewerUserId),
                inArray(savedPosts.postId, idList)
              )
            )
        : Promise.resolve([]),
      loadPostMentions(db, idList),
    ]);

  const mediaByPost = new Map<string, PostMediaItem[]>();
  for (const row of mediaRows) {
    if (!row.postId) {
      continue;
    }
    const list = mediaByPost.get(row.postId);
    const item: PostMediaItem = {
      id: row.id,
      source: row.source,
      status: row.status,
      storageKey: row.storageKey,
      externalUrl: row.externalUrl,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      width: row.width,
      height: row.height,
      sortOrder: row.sortOrder,
    };
    if (list) {
      list.push(item);
    } else {
      mediaByPost.set(row.postId, [item]);
    }
  }

  const previewByPost = new Map<string, PostLinkPreviewItem>();
  for (const row of previewRows) {
    previewByPost.set(row.postId, {
      url: row.url,
      title: row.title,
      description: row.description,
      imageUrl: row.imageUrl,
      siteName: row.siteName,
      fetchedAt: row.fetchedAt,
    });
  }

  const likeCounts = new Map<string, number>();
  for (const row of likeCountRows) {
    likeCounts.set(row.targetId, Number(row.count));
  }

  const commentCounts = new Map<string, number>();
  for (const row of commentCountRows) {
    commentCounts.set(row.postId, Number(row.count));
  }

  const viewerLikedSet = new Set(viewerLikeRows.map((row) => row.targetId));
  const viewerSavedSet = new Set(viewerSavedRows.map((row) => row.postId));
  const rowById = new Map(baseRows.map((row) => [row.id, row]));

  const ordered: PostView[] = [];
  for (const id of postIds) {
    const row = rowById.get(id);
    if (!row) {
      continue;
    }
    ordered.push({
      id: row.id,
      authorId: row.authorId,
      author: {
        handle: row.authorHandle,
        displayName: row.authorDisplayName,
        avatarMediaId: row.authorAvatarMediaId,
        niche: row.authorNiche,
      },
      topic: {
        id: row.topicId,
        slug: row.topicSlug,
        name: row.topicName,
      },
      segment: row.segment,
      project: row.project,
      body: row.body,
      mentions: mentionsByPost.get(row.id) ?? [],
      allowExternalShare: row.allowExternalShare,
      pinnedAt: row.pinnedAt,
      editedAt: row.editedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      media: mediaByPost.get(row.id) ?? [],
      linkPreview: previewByPost.get(row.id) ?? null,
      likeCount: likeCounts.get(row.id) ?? 0,
      commentCount: commentCounts.get(row.id) ?? 0,
      likedByViewer: viewerLikedSet.has(row.id),
      savedByViewer: viewerSavedSet.has(row.id),
    });
  }

  return ordered;
}

/** O link do projeto tem preferencia sobre o primeiro link do texto. */
function previewUrlOf(
  body: string,
  project: Pick<ProjectFields, "url"> | null
): string | null {
  return project?.url ?? extractFirstHttpUrl(body);
}

/** As imagens precisam ser de quem publica, novas e iguais ao que foi enviado. */
async function assertPendingPostMedia(
  db: Database,
  userId: string,
  mediaAssetIds: readonly string[],
  mediaStorage?: MediaStorage
): Promise<void> {
  if (mediaAssetIds.length === 0) {
    return;
  }
  const assetRows = await db
    .select({
      id: mediaAssets.id,
      ownerUserId: mediaAssets.ownerUserId,
      purpose: mediaAssets.purpose,
      source: mediaAssets.source,
      status: mediaAssets.status,
      storageKey: mediaAssets.storageKey,
      mimeType: mediaAssets.mimeType,
      sizeBytes: mediaAssets.sizeBytes,
    })
    .from(mediaAssets)
    .where(inArray(mediaAssets.id, [...mediaAssetIds]));

  const assetById = new Map(assetRows.map((row) => [row.id, row]));
  for (const id of mediaAssetIds) {
    const asset = assetById.get(id);
    if (
      !asset ||
      asset.ownerUserId !== userId ||
      asset.purpose !== "post" ||
      asset.status !== "pending"
    ) {
      throw new CommunityError(
        "INVALID_MEDIA",
        400,
        "Uma ou mais mídias são inválidas ou não pertencem à sua conta."
      );
    }

    if (
      mediaStorage &&
      asset.source === "r2" &&
      asset.storageKey !== null
    ) {
      try {
        await verifyUploadedR2Asset(mediaStorage, {
          id: asset.id,
          purpose: asset.purpose,
          storageKey: asset.storageKey,
          mimeType: asset.mimeType,
          sizeBytes: asset.sizeBytes,
        });
      } catch (error) {
        if (error instanceof MediaError) {
          throw new CommunityError("INVALID_MEDIA", error.status, error.message);
        }
        throw error;
      }
    }
  }
}

export async function createPost(
  db: Database,
  userId: string,
  rawInput: CreatePostInput,
  options: CreatePostOptions = {}
): Promise<PostView> {
  const now = options.now ?? new Date();
  const parsed = createPostInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new CommunityError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Dados da publicação inválidos."
    );
  }

  const { body, mediaAssetIds, segment, allowExternalShare, project } =
    parsed.data;

  const [topicRow] = await db
    .select({ id: topics.id })
    .from(topics)
    .where(
      and(
        isNull(topics.archivedAt),
        project ? undefined : eq(topics.id, parsed.data.topicId ?? "")
      )
    )
    .orderBy(
      desc(eq(topics.slug, PROJECT_TOPIC_SLUG)),
      asc(topics.sortOrder)
    )
    .limit(1);

  if (!topicRow) {
    throw new CommunityError(
      "NOT_FOUND",
      404,
      "Tópico não encontrado ou arquivado."
    );
  }

  await assertPendingPostMedia(db, userId, mediaAssetIds, options.mediaStorage);

  const postId = crypto.randomUUID();
  // Nunca usar INSERT OR REPLACE em posts (recursive_triggers = 0 no D1).
  const batchStatements: BatchItem<"sqlite">[] = [
    db.insert(posts).values({
      id: postId,
      authorId: userId,
      topicId: topicRow.id,
      body,
      segment,
      allowExternalShare,
      pinnedAt: null,
      editedAt: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    }),
  ];

  mediaAssetIds.forEach((assetId, sortOrder) => {
    batchStatements.push(
      db
        .update(mediaAssets)
        .set({
          status: "attached",
          postId,
          sortOrder,
        })
        .where(
          and(
            eq(mediaAssets.id, assetId),
            eq(mediaAssets.ownerUserId, userId),
            eq(mediaAssets.purpose, "post"),
            eq(mediaAssets.status, "pending")
          )
        )
    );
  });

  // Depois das midias: a conferencia delas usa a posicao no lote.
  if (project) {
    batchStatements.push(
      db.insert(projects).values({ postId, ...project, createdAt: now })
    );
  }
  batchStatements.push(
    ...(await mentionStatements(db, { postId, commentId: null }, body, now, {
      isNew: true,
    }))
  );

  const [first, ...rest] = batchStatements;
  if (!first) {
    throw new Error("Failed to build post batch");
  }
  const batchResults = await db.batch([first, ...rest]);

  // Verifica se todas as midias foram promovidas atomicamente (protege contra corrida de anexo duplo).
  for (let i = 0; i < mediaAssetIds.length; i += 1) {
    const updateResult = batchResults[i + 1] as { meta?: { changes?: number } } | undefined;
    const changes = Number(updateResult?.meta?.changes ?? 0);
    if (changes !== 1) {
      await db.batch([
        db
          .update(mediaAssets)
          .set({ status: "pending", postId: null, sortOrder: 0 })
          .where(
            and(
              eq(mediaAssets.postId, postId),
              eq(mediaAssets.ownerUserId, userId)
            )
          ),
        db.delete(posts).where(eq(posts.id, postId)),
      ]);
      throw new CommunityError(
        "INVALID_MEDIA",
        409,
        "Uma ou mais mídias já foram anexadas a outra publicação."
      );
    }
  }

  if (options.extractLinkPreview) {
    const firstUrl = previewUrlOf(body, project);
    if (firstUrl) {
      await persistPostLinkPreview(
        db,
        postId,
        firstUrl,
        options.linkPreviewOptions,
        now
      );
    }
  }

  const created = await getPostById(db, postId, userId);
  if (!created) {
    throw new Error("Failed to load created post");
  }
  return created;
}

export async function updatePost(
  db: Database,
  userId: string,
  postId: string,
  rawInput: UpdatePostInput,
  options: CreatePostOptions = {}
): Promise<PostView> {
  const now = options.now ?? new Date();
  const parsed = updatePostInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new CommunityError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Dados de edição inválidos."
    );
  }
  const { body, mediaAssetIds } = parsed.data;

  const [existing] = await db
    .select({
      authorId: posts.authorId,
      deletedAt: posts.deletedAt,
      body: posts.body,
      project: {
        title: projects.title,
        url: projects.url,
        inProgress: projects.inProgress,
      },
    })
    .from(posts)
    .leftJoin(projects, eq(projects.postId, posts.id))
    .where(eq(posts.id, postId))
    .limit(1);

  if (!existing || existing.deletedAt !== null) {
    throw new CommunityError("NOT_FOUND", 404, "Publicação não encontrada.");
  }

  if (existing.authorId !== userId) {
    throw new CommunityError(
      "FORBIDDEN",
      403,
      "Você só pode editar suas próprias publicações."
    );
  }

  if (parsed.data.project && !existing.project) {
    throw new CommunityError(
      "VALIDATION_ERROR",
      400,
      "Esta publicação não é um projeto."
    );
  }
  const project = existing.project
    ? (parsed.data.project ?? existing.project)
    : null;

  const attached = (
    await db
      .select({ id: mediaAssets.id })
      .from(mediaAssets)
      .where(
        and(eq(mediaAssets.postId, postId), eq(mediaAssets.status, "attached"))
      )
  ).map((row) => row.id);

  if (body.length === 0) {
    if (project) {
      throw new CommunityError("VALIDATION_ERROR", 400, PROJECT_WITHOUT_BODY);
    }
    if ((mediaAssetIds ?? attached).length === 0) {
      throw new CommunityError(
        "VALIDATION_ERROR",
        400,
        "A publicação precisa ter texto ou pelo menos uma mídia."
      );
    }
  }

  const statements: BatchItem<"sqlite">[] = await mentionStatements(
    db,
    { postId, commentId: null },
    body,
    now
  );
  if (project) {
    // Mesmo sem mudar o nome: e este comando que devolve o nome para a busca.
    statements.push(
      db.update(projects).set(project).where(eq(projects.postId, postId))
    );
  }
  if (mediaAssetIds) {
    const added = mediaAssetIds.filter((id) => !attached.includes(id));
    await assertPendingPostMedia(db, userId, added, options.mediaStorage);
    statements.push(
      ...replaceMediaStatements(db, { userId, postId, attached, mediaAssetIds })
    );
  }

  const oldPreviewUrl = previewUrlOf(existing.body, existing.project);
  const previewUrl = previewUrlOf(body, project);
  const previewChanged =
    options.extractLinkPreview === true && previewUrl !== oldPreviewUrl;
  if (previewChanged) {
    statements.push(
      db.delete(postLinkPreviews).where(eq(postLinkPreviews.postId, postId))
    );
  }

  await db.batch([
    db
      .update(posts)
      .set({ body, editedAt: now, updatedAt: now })
      .where(and(eq(posts.id, postId), isNull(posts.deletedAt))),
    ...statements,
  ]);

  if (previewChanged && previewUrl) {
    await persistPostLinkPreview(
      db,
      postId,
      previewUrl,
      options.linkPreviewOptions,
      now
    );
  }

  const updated = await getPostById(db, postId, userId);
  if (!updated) {
    throw new CommunityError("NOT_FOUND", 404, "Publicação não encontrada.");
  }
  return updated;
}

/** Deixa as imagens do Post iguais a lista: tira, ordena e anexa. */
function replaceMediaStatements(
  db: Database,
  {
    userId,
    postId,
    attached,
    mediaAssetIds,
  }: {
    userId: string;
    postId: string;
    attached: readonly string[];
    mediaAssetIds: readonly string[];
  }
): BatchItem<"sqlite">[] {
  const removed = attached.filter((id) => !mediaAssetIds.includes(id));
  return [
    ...(removed.length > 0
      ? [
          db
            .update(mediaAssets)
            .set({ status: "pending_delete", postId: null })
            .where(
              and(
                inArray(mediaAssets.id, removed),
                eq(mediaAssets.postId, postId)
              )
            ),
        ]
      : []),
    ...mediaAssetIds.map((assetId, sortOrder) =>
      db
        .update(mediaAssets)
        .set({ status: "attached", postId, sortOrder })
        .where(
          and(
            eq(mediaAssets.id, assetId),
            eq(mediaAssets.ownerUserId, userId),
            attached.includes(assetId)
              ? eq(mediaAssets.postId, postId)
              : eq(mediaAssets.status, "pending")
          )
        )
    ),
  ];
}

export async function deletePost(
  db: Database,
  actor: CommunityActor,
  postId: string,
  now: Date = new Date()
): Promise<{ deleted: true; markedMediaCount: number }> {
  const [existing] = await db
    .select({
      id: posts.id,
      authorId: posts.authorId,
      deletedAt: posts.deletedAt,
    })
    .from(posts)
    .where(eq(posts.id, postId))
    .limit(1);

  if (!existing || existing.deletedAt !== null) {
    throw new CommunityError("NOT_FOUND", 404, "Publicação não encontrada.");
  }

  if (existing.authorId !== actor.userId && actor.role !== "admin") {
    throw new CommunityError(
      "FORBIDDEN",
      403,
      "Você não tem permissão para apagar esta publicação."
    );
  }

  const attachedMedia = await db
    .select({ id: mediaAssets.id })
    .from(mediaAssets)
    .where(eq(mediaAssets.postId, postId));

  const postComments = await db
    .select({ id: comments.id })
    .from(comments)
    .where(eq(comments.postId, postId));
  const commentIds = postComments.map((c) => c.id);

  const commentMediaIds: string[] = [];
  if (commentIds.length > 0) {
    const commentMediaRows = await db
      .select({ id: mediaAssets.id })
      .from(mediaAssets)
      .where(inArray(mediaAssets.commentId, commentIds));
    commentMediaIds.push(...commentMediaRows.map((m) => m.id));
  }

  const allMediaIds = Array.from(
    new Set([...attachedMedia.map((m) => m.id), ...commentMediaIds])
  );

  const batchStatements: BatchItem<"sqlite">[] = [
    // Soft delete dispara trg_posts_fts_delete via UPDATE OF deleted_at.
    db
      .update(posts)
      .set({
        deletedAt: now,
        updatedAt: now,
      })
      .where(and(eq(posts.id, postId), isNull(posts.deletedAt))),
  ];

  if (allMediaIds.length > 0) {
    batchStatements.push(
      db
        .update(mediaAssets)
        .set({
          status: "pending_delete",
          postId: null,
          commentId: null,
        })
        .where(inArray(mediaAssets.id, allMediaIds))
    );
  }

  const [first, ...rest] = batchStatements;
  if (first) {
    await db.batch([first, ...rest]);
  }

  return { deleted: true, markedMediaCount: allMediaIds.length };
}

/** So o autor decide se o texto do Post pode sair do Club. Nem Admin muda. */
export async function setPostExternalShare(
  db: Database,
  userId: string,
  postId: string,
  allow: boolean,
  now: Date = new Date()
): Promise<void> {
  const [updated] = await db
    .update(posts)
    .set({ allowExternalShare: allow, updatedAt: now })
    .where(
      and(
        eq(posts.id, postId),
        eq(posts.authorId, userId),
        isNull(posts.deletedAt)
      )
    )
    .returning({ id: posts.id });

  if (!updated) {
    throw new CommunityError("NOT_FOUND", 404, "Publicação não encontrada.");
  }
}

export interface PublicPostView {
  topicName: string;
  isProject: boolean;
  commentCount: number;
  /** Nulo quando o autor nao liberou ou quando o Post so tem midia. */
  shared: {
    projectTitle: string | null;
    body: string;
    authorName: string;
    authorNiche: ProfileNiche | null;
    /** Sorteia o avatar de olhos; nunca vai para o texto da pagina. */
    avatarSeed: string;
  } | null;
}

/** O que um Visitor pode ver de um Post. Midia e comentarios ficam no Club. */
export async function getPublicPost(
  db: Database,
  postId: string
): Promise<PublicPostView | null> {
  const post = await getPostById(db, postId);
  if (!post) {
    return null;
  }
  return {
    topicName: post.topic.name,
    isProject: post.project !== null,
    commentCount: post.commentCount,
    shared:
      post.allowExternalShare && post.body.length > 0
        ? {
            projectTitle: post.project?.title ?? null,
            body: post.body,
            authorName: post.author.displayName ?? "Membro",
            authorNiche: post.author.niche,
            avatarSeed: post.author.handle ?? post.authorId,
          }
        : null,
  };
}

export async function setPostPinned(
  db: Database,
  actor: CommunityActor,
  postId: string,
  pinned: boolean,
  now: Date = new Date()
): Promise<PostView> {
  if (actor.role !== "admin") {
    throw new CommunityError(
      "FORBIDDEN",
      403,
      "Apenas administradores podem fixar publicações."
    );
  }

  const [updated] = await db
    .update(posts)
    .set({
      pinnedAt: pinned ? now : null,
      updatedAt: now,
    })
    .where(and(eq(posts.id, postId), isNull(posts.deletedAt)))
    .returning({ id: posts.id });

  if (!updated) {
    throw new CommunityError("NOT_FOUND", 404, "Publicação não encontrada.");
  }

  const post = await getPostById(db, postId, actor.userId);
  if (!post) {
    throw new CommunityError("NOT_FOUND", 404, "Publicação não encontrada.");
  }
  return post;
}

export async function getPostById(
  db: Database,
  postId: string,
  viewerUserId?: string
): Promise<PostView | null> {
  const results = await hydratePosts(db, [postId], viewerUserId);
  return results[0] ?? null;
}

export async function listFeedPosts(
  db: Database,
  rawParams: ListFeedParams = {},
  viewerUserId?: string
): Promise<FeedPage> {
  const parsed = listFeedParamsSchema.safeParse(rawParams);
  if (!parsed.success) {
    throw new CommunityError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Parâmetros do feed inválidos."
    );
  }

  const { topicSlug, segment, sort, limit, cursor } = parsed.data;
  const conditions = [isNull(posts.deletedAt), AUTHOR_NOT_SUSPENDED_SQL];
  let skipPinned = false;
  let pinnedAfter: SQL | undefined;
  let unpinnedAfter: SQL | undefined;

  if (topicSlug) {
    const [topicRow] = await db
      .select({ id: topics.id })
      .from(topics)
      .where(and(eq(topics.slug, topicSlug), isNull(topics.archivedAt)))
      .limit(1);
    if (!topicRow) {
      return { items: [], nextCursor: null };
    }
    conditions.push(eq(posts.topicId, topicRow.id));
  }

  if (segment) {
    conditions.push(eq(posts.segment, segment));
  }

  if (cursor) {
    const decoded = decodeFeedCursor(cursor);
    const cursorDate = new Date(decoded.t);
    if ((sort === "commented") !== (decoded.c !== undefined)) {
      throw new CommunityError(
        "VALIDATION_ERROR",
        400,
        "Cursor de paginação inválido."
      );
    }
    if (decoded.c !== undefined) {
      const afterCommented = or(
        lt(COMMENT_COUNT_SQL, decoded.c),
        and(
          eq(COMMENT_COUNT_SQL, decoded.c),
          or(
            lt(posts.createdAt, cursorDate),
            and(eq(posts.createdAt, cursorDate), lt(posts.id, decoded.i))
          )
        )
      );
      if (afterCommented) {
        conditions.push(afterCommented);
      }
    } else {
      // O limite de data fora do OR deixa o indice pular direto para a pagina.
      const afterCursor = and(
        lte(posts.createdAt, cursorDate),
        or(
          lt(posts.createdAt, cursorDate),
          and(eq(posts.createdAt, cursorDate), lt(posts.id, decoded.i))
        )
      );
      skipPinned = !decoded.p;
      pinnedAfter = decoded.p ? afterCursor : undefined;
      unpinnedAfter = decoded.p ? undefined : afterCursor;
    }
  }

  const selectRows = (
    take: number,
    where: SQL | undefined,
    ...order: SQL[]
  ) =>
    db
      .select({
        id: posts.id,
        pinnedAt: posts.pinnedAt,
        createdAt: posts.createdAt,
        commentCount: COMMENT_COUNT_SQL,
      })
      .from(posts)
      .where(and(...conditions, where))
      .orderBy(...order, desc(posts.createdAt), desc(posts.id))
      .limit(take);

  const wanted = limit + 1;
  let idRows;
  if (sort === "commented") {
    idRows = await selectRows(wanted, undefined, desc(COMMENT_COUNT_SQL));
  } else {
    // Fixados e o resto em duas leituras: numa so, o banco le todos os posts.
    idRows = skipPinned
      ? []
      : await selectRows(wanted, and(isNotNull(posts.pinnedAt), pinnedAfter));
    if (idRows.length < wanted) {
      idRows.push(
        ...(await selectRows(
          wanted - idRows.length,
          and(isNull(posts.pinnedAt), unpinnedAfter)
        ))
      );
    }
  }

  const hasMore = idRows.length > limit;
  const pageRows = hasMore ? idRows.slice(0, limit) : idRows;
  const items = await hydratePosts(
    db,
    pageRows.map((row) => row.id),
    viewerUserId
  );

  let nextCursor: string | null = null;
  if (hasMore && pageRows.length > 0) {
    const last = pageRows[pageRows.length - 1];
    if (last) {
      nextCursor = encodeFeedCursor({
        p: last.pinnedAt !== null,
        t: last.createdAt.getTime(),
        i: last.id,
        ...(sort === "commented" ? { c: Number(last.commentCount) } : {}),
      });
    }
  }

  return { items, nextCursor };
}

export async function countNewPostsSince(
  db: Database,
  since: Date,
  { topicSlug, segment }: { topicSlug?: string; segment?: Segment } = {}
): Promise<number> {
  const conditions = [
    isNull(posts.deletedAt),
    AUTHOR_NOT_SUSPENDED_SQL,
    gt(posts.createdAt, since),
  ];

  if (topicSlug) {
    const [topicRow] = await db
      .select({ id: topics.id })
      .from(topics)
      .where(and(eq(topics.slug, topicSlug), isNull(topics.archivedAt)))
      .limit(1);
    if (!topicRow) {
      return 0;
    }
    conditions.push(eq(posts.topicId, topicRow.id));
  }

  if (segment) {
    conditions.push(eq(posts.segment, segment));
  }

  // Separado por fixado ou nao para o indice do feed achar so os novos.
  const counts = await Promise.all(
    [isNull(posts.pinnedAt), isNotNull(posts.pinnedAt)].map((pinned) =>
      db.$count(posts, and(...conditions, pinned))
    )
  );
  return counts.reduce((total, count) => total + count, 0);
}

export async function searchPostsFts(
  db: Database,
  rawParams: SearchPostsParams,
  viewerUserId?: string
): Promise<PostView[]> {
  const parsed = searchPostsParamsSchema.safeParse(rawParams);
  if (!parsed.success) {
    throw new CommunityError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Parâmetros de busca inválidos."
    );
  }

  const ftsQuery = sanitizeFtsQuery(parsed.data.query);
  if (!ftsQuery) {
    return [];
  }

  let matchedRows: Array<{ id: string }>;
  if (parsed.data.topicSlug) {
    matchedRows = await db.all<{ id: string }>(sql`
      SELECT p.id AS id
      FROM posts_fts
      INNER JOIN posts p ON p.id = posts_fts.post_id
      INNER JOIN topics t ON t.id = p.topic_id
      WHERE posts_fts MATCH ${ftsQuery}
        AND p.deleted_at IS NULL
        AND t.archived_at IS NULL
        AND t.slug = ${parsed.data.topicSlug}
        AND NOT EXISTS (
          SELECT 1
          FROM suspensions s
          WHERE s.user_id = p.author_id
            AND s.active = 1
        )
      ORDER BY bm25(posts_fts), p.created_at DESC, p.id DESC
      LIMIT ${parsed.data.limit}
      OFFSET ${parsed.data.offset}
    `);
  } else {
    matchedRows = await db.all<{ id: string }>(sql`
      SELECT p.id AS id
      FROM posts_fts
      INNER JOIN posts p ON p.id = posts_fts.post_id
      WHERE posts_fts MATCH ${ftsQuery}
        AND p.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1
          FROM suspensions s
          WHERE s.user_id = p.author_id
            AND s.active = 1
        )
      ORDER BY bm25(posts_fts), p.created_at DESC, p.id DESC
      LIMIT ${parsed.data.limit}
      OFFSET ${parsed.data.offset}
    `);
  }

  return hydratePosts(
    db,
    matchedRows.map((row) => row.id),
    viewerUserId
  );
}

export async function hasPinnedPost(db: Database): Promise<boolean> {
  const rows = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(isNotNull(posts.pinnedAt), isNull(posts.deletedAt)))
    .limit(1);
  return rows.length > 0;
}
