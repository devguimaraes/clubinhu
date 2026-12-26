import { and, desc, eq, isNull } from "drizzle-orm";
import type { Database } from "@/db";
import { posts, savedPosts } from "@/db/schema";
import { CommunityError } from "./errors";
import { AUTHOR_NOT_SUSPENDED_SQL, hydratePosts, type PostView } from "./posts";

/** Lista particular: ninguem alem do Member sabe o que ele salvou. */
export async function setPostSaved(
  db: Database,
  userId: string,
  postId: string,
  saved: boolean,
  now: Date = new Date()
): Promise<void> {
  if (!saved) {
    await db
      .delete(savedPosts)
      .where(and(eq(savedPosts.userId, userId), eq(savedPosts.postId, postId)));
    return;
  }

  const [post] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.id, postId), isNull(posts.deletedAt)))
    .limit(1);
  if (!post) {
    throw new CommunityError("NOT_FOUND", 404, "Publicação não encontrada.");
  }
  await db
    .insert(savedPosts)
    .values({ userId, postId, createdAt: now })
    .onConflictDoNothing();
}

export interface PostListPage {
  items: PostView[];
  hasMore: boolean;
}

export interface PostListParams {
  limit?: number;
  offset?: number;
}

export async function listSavedPosts(
  db: Database,
  userId: string,
  { limit = 20, offset = 0 }: PostListParams = {}
): Promise<PostListPage> {
  const rows = await db
    .select({ id: posts.id })
    .from(savedPosts)
    .innerJoin(posts, eq(posts.id, savedPosts.postId))
    .where(
      and(
        eq(savedPosts.userId, userId),
        isNull(posts.deletedAt),
        AUTHOR_NOT_SUSPENDED_SQL
      )
    )
    .orderBy(desc(savedPosts.createdAt), desc(posts.id))
    .limit(limit + 1)
    .offset(offset);
  return toPostListPage(db, rows, limit, userId);
}

export async function listPostsByAuthor(
  db: Database,
  authorId: string,
  viewerUserId: string,
  { limit = 20, offset = 0 }: PostListParams = {}
): Promise<PostListPage> {
  const rows = await db
    .select({ id: posts.id })
    .from(posts)
    .where(
      and(
        eq(posts.authorId, authorId),
        isNull(posts.deletedAt),
        AUTHOR_NOT_SUSPENDED_SQL
      )
    )
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(limit + 1)
    .offset(offset);
  return toPostListPage(db, rows, limit, viewerUserId);
}

export async function toPostListPage(
  db: Database,
  rows: readonly { id: string }[],
  limit: number,
  viewerUserId: string
): Promise<PostListPage> {
  return {
    items: await hydratePosts(
      db,
      rows.slice(0, limit).map((row) => row.id),
      viewerUserId
    ),
    hasMore: rows.length > limit,
  };
}
