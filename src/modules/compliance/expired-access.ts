import { lt } from "drizzle-orm";
import type { Database } from "@/db";
import { sessions, verifications } from "@/db/schema";

/**
 * Sessoes vencidas guardam IP e navegador, e links vencidos guardam quem
 * pediu. Ninguem entra mais com eles, entao saem na limpeza diaria.
 */
export async function purgeExpiredAccess(
  db: Database,
  now: Date = new Date()
): Promise<{ sessionsCount: number; linksCount: number }> {
  const [expiredSessions, expiredLinks] = await db.batch([
    db
      .delete(sessions)
      .where(lt(sessions.expiresAt, now))
      .returning({ id: sessions.id }),
    db
      .delete(verifications)
      .where(lt(verifications.expiresAt, now))
      .returning({ id: verifications.id }),
  ]);
  return {
    sessionsCount: expiredSessions.length,
    linksCount: expiredLinks.length,
  };
}
