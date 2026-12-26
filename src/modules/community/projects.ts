import { and, desc, eq, isNull, type SQL, sql } from "drizzle-orm";
import type { Database } from "@/db";
import type { Segment } from "@/db/constants";
import { posts, projects } from "@/db/schema";
import { AUTHOR_NOT_SUSPENDED_SQL } from "./posts";
import {
  type PostListPage,
  type PostListParams,
  toPostListPage,
} from "./saved-posts";

export const PROJECT_SORTS = ["recent", "voted"] as const;
export type ProjectSort = (typeof PROJECT_SORTS)[number];

/** O voto de um Project e a curtida do Post dele. */
const VOTE_COUNT_SQL = sql<number>`(
  SELECT count(*)
  FROM likes l
  WHERE l.target_type = 'post'
    AND l.target_id = ${projects.postId}
)`;

export interface ListProjectsParams extends PostListParams {
  sort?: ProjectSort;
  segment?: Segment;
  /** So os projetos de um Member. */
  authorId?: string;
}

export async function listProjects(
  db: Database,
  viewerUserId: string,
  {
    sort = "recent",
    segment,
    authorId,
    limit = 20,
    offset = 0,
  }: ListProjectsParams = {}
): Promise<PostListPage> {
  const newestFirst: SQL[] = [desc(projects.createdAt), desc(projects.postId)];
  const rows = await db
    .select({ id: projects.postId })
    .from(projects)
    .innerJoin(posts, eq(posts.id, projects.postId))
    .where(
      and(
        isNull(posts.deletedAt),
        AUTHOR_NOT_SUSPENDED_SQL,
        segment ? eq(posts.segment, segment) : undefined,
        authorId ? eq(posts.authorId, authorId) : undefined
      )
    )
    .orderBy(
      ...(sort === "voted" ? [desc(VOTE_COUNT_SQL)] : []),
      ...newestFirst
    )
    .limit(limit + 1)
    .offset(offset);
  return toPostListPage(db, rows, limit, viewerUserId);
}

export async function hasProjects(
  db: Database,
  authorId: string
): Promise<boolean> {
  const rows = await db
    .select({ id: projects.postId })
    .from(posts)
    .innerJoin(projects, eq(projects.postId, posts.id))
    .where(and(eq(posts.authorId, authorId), isNull(posts.deletedAt)))
    .limit(1);
  return rows.length > 0;
}
