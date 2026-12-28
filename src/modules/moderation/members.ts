import { and, desc, eq, or, sql } from "drizzle-orm";
import type { Database } from "@/db";
import type { UserRole } from "@/db/constants";
import { profiles, suspensions, users } from "@/db/schema";
import type { CommunityActor } from "@/modules/community";
import { ModerationError } from "./errors";

export interface AdminMemberView {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  handle: string | null;
  suspensionReason: string | null;
}

/** Quem tem conta, da mais nova para a mais antiga. Busca nome, arroba e e-mail. */
export async function listMembersForAdmin(
  db: Database,
  actor: CommunityActor,
  { query, limit, offset }: { query: string; limit: number; offset: number }
): Promise<AdminMemberView[]> {
  if (actor.role !== "admin") {
    throw new ModerationError(
      "FORBIDDEN",
      403,
      "Só a equipe do Grupinho pode ver esta lista."
    );
  }
  const term = query.trim().replace(/^@/, "").toLowerCase();
  const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
  return db
    .select({
      id: users.id,
      // Quem ja fez a carteirinha aparece com o nome que os outros veem.
      name: sql<string>`coalesce(${profiles.displayName}, ${users.name})`,
      email: users.email,
      emailVerified: users.emailVerified,
      role: users.role,
      handle: profiles.handle,
      suspensionReason: suspensions.reason,
    })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .leftJoin(
      suspensions,
      and(eq(suspensions.userId, users.id), eq(suspensions.active, true))
    )
    .where(
      term === ""
        ? undefined
        : or(
            ...[
              profiles.displayName,
              users.name,
              profiles.handle,
              users.email,
            ].map((column) => sql`lower(${column}) LIKE ${pattern} ESCAPE '\\'`)
          )
    )
    .orderBy(desc(users.createdAt), desc(users.id))
    .limit(limit)
    .offset(offset);
}
