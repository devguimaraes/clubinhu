import { and, asc, desc, eq, gt, inArray, isNotNull, lte, ne, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import type { UserRole } from "@/db/constants";
import {
  liveChatMessages,
  liveReminders,
  liveSessions,
  mediaAssets,
  profiles,
  users,
} from "@/db/schema";
import { LiveError } from "./errors";
import { parseYoutubeId } from "./youtube";

export { LiveError, type LiveErrorCode } from "./errors";
export { parseYoutubeId } from "./youtube";

/** Uma live atrasada continua na agenda por este tempo. */
const LATE_START_MS = 6 * 60 * 60 * 1000;
export const LIVE_CHAT_WINDOW = 100;
export const LIVE_MESSAGE_MAX = 300;

export interface LiveActor {
  userId: string;
  role: UserRole;
}

export const liveInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Dê um título para a live.")
    .max(120, "O título pode ter no máximo 120 caracteres."),
  guestName: z
    .string()
    .trim()
    .min(2, "Diga quem vai falar.")
    .max(80, "O nome pode ter no máximo 80 caracteres."),
  guestRole: z
    .string()
    .trim()
    .max(120, "Cargo e empresa podem ter no máximo 120 caracteres.")
    .default(""),
  startsAt: z.coerce.date({ error: "Escolha o dia e a hora." }),
  youtubeUrl: z.string().trim().max(500).default(""),
  guestPhotoMediaId: z.string().uuid().nullable().default(null),
});

export type LiveInput = z.input<typeof liveInputSchema>;
export type LiveView = typeof liveSessions.$inferSelect;

function assertAdmin(actor: LiveActor): void {
  if (actor.role !== "admin") {
    throw new LiveError("FORBIDDEN", 403, "Só administradores cuidam das lives.");
  }
}

async function parseLiveInput(
  db: Database,
  actor: LiveActor,
  rawInput: LiveInput,
  currentPhotoId: string | null
) {
  const parsed = liveInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new LiveError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Confira os dados da live."
    );
  }
  const { youtubeUrl, guestRole, ...rest } = parsed.data;
  const youtubeId = youtubeUrl ? parseYoutubeId(youtubeUrl) : null;
  if (youtubeUrl && !youtubeId) {
    throw new LiveError(
      "VALIDATION_ERROR",
      400,
      "Esse link não parece ser de um vídeo do YouTube."
    );
  }

  const photoId = rest.guestPhotoMediaId;
  if (photoId && photoId !== currentPhotoId) {
    const [promoted] = await db
      .update(mediaAssets)
      .set({ status: "attached" })
      .where(
        and(
          eq(mediaAssets.id, photoId),
          eq(mediaAssets.ownerUserId, actor.userId),
          eq(mediaAssets.purpose, "avatar"),
          eq(mediaAssets.status, "pending")
        )
      )
      .returning({ id: mediaAssets.id });
    if (!promoted) {
      throw new LiveError("VALIDATION_ERROR", 400, "Envie a foto de novo.");
    }
  }
  return { ...rest, guestRole: guestRole || null, youtubeId };
}

/** A foto antiga vai para a limpeza diaria do R2. */
async function discardPhoto(db: Database, mediaId: string | null) {
  if (mediaId) {
    await db
      .update(mediaAssets)
      .set({ status: "pending_delete", ownerUserId: null })
      .where(eq(mediaAssets.id, mediaId));
  }
}

export async function createLive(
  db: Database,
  actor: LiveActor,
  rawInput: LiveInput,
  now: Date = new Date()
): Promise<LiveView> {
  assertAdmin(actor);
  const data = await parseLiveInput(db, actor, rawInput, null);
  const [live] = await db
    .insert(liveSessions)
    .values({
      id: crypto.randomUUID(),
      ...data,
      status: "scheduled",
      createdByAdminId: actor.userId,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  if (!live) {
    throw new Error("Failed to create live session");
  }
  return live;
}

export async function updateLive(
  db: Database,
  actor: LiveActor,
  liveId: string,
  rawInput: LiveInput,
  now: Date = new Date()
): Promise<LiveView> {
  assertAdmin(actor);
  const existing = await requireLive(db, liveId);
  const data = await parseLiveInput(
    db,
    actor,
    rawInput,
    existing.guestPhotoMediaId
  );
  if (existing.status === "live" && !data.youtubeId) {
    throw new LiveError(
      "VALIDATION_ERROR",
      400,
      "A sala está aberta: o link do vídeo não pode ficar vazio."
    );
  }
  const [live] = await db
    .update(liveSessions)
    .set({ ...data, updatedAt: now })
    .where(eq(liveSessions.id, liveId))
    .returning();
  if (existing.guestPhotoMediaId !== data.guestPhotoMediaId) {
    await discardPhoto(db, existing.guestPhotoMediaId);
  }
  return live ?? existing;
}

export async function deleteLive(
  db: Database,
  actor: LiveActor,
  liveId: string
): Promise<void> {
  assertAdmin(actor);
  const existing = await requireLive(db, liveId);
  await db.delete(liveSessions).where(eq(liveSessions.id, liveId));
  await discardPhoto(db, existing.guestPhotoMediaId);
}

export async function openLive(
  db: Database,
  actor: LiveActor,
  liveId: string,
  now: Date = new Date()
): Promise<LiveView> {
  assertAdmin(actor);
  const existing = await requireLive(db, liveId);
  if (existing.status === "live") {
    return existing;
  }
  if (!existing.youtubeId) {
    throw new LiveError(
      "VALIDATION_ERROR",
      400,
      "Falta o link do YouTube para abrir a sala."
    );
  }
  const [other] = await db
    .select({ title: liveSessions.title })
    .from(liveSessions)
    .where(and(eq(liveSessions.status, "live"), ne(liveSessions.id, liveId)))
    .limit(1);
  if (other) {
    throw new LiveError(
      "CONFLICT",
      409,
      `“${other.title}” ainda está no ar. Encerre antes de abrir outra.`
    );
  }
  const [live] = await db
    .update(liveSessions)
    .set({ status: "live", openedAt: now, endedAt: null, updatedAt: now })
    .where(eq(liveSessions.id, liveId))
    .returning();
  return live ?? existing;
}

export async function endLive(
  db: Database,
  actor: LiveActor,
  liveId: string,
  now: Date = new Date()
): Promise<LiveView> {
  assertAdmin(actor);
  const [live] = await db
    .update(liveSessions)
    .set({ status: "ended", endedAt: now, updatedAt: now })
    .where(and(eq(liveSessions.id, liveId), eq(liveSessions.status, "live")))
    .returning();
  if (!live) {
    throw new LiveError("CONFLICT", 409, "Essa live não está no ar.");
  }
  return live;
}

export async function getLive(
  db: Database,
  liveId: string
): Promise<LiveView | null> {
  const [live] = await db
    .select()
    .from(liveSessions)
    .where(eq(liveSessions.id, liveId))
    .limit(1);
  return live ?? null;
}

async function requireLive(db: Database, liveId: string): Promise<LiveView> {
  const live = await getLive(db, liveId);
  if (!live) {
    throw new LiveError("NOT_FOUND", 404, "Live não encontrada.");
  }
  return live;
}

export async function listLivesForAdmin(
  db: Database,
  actor: LiveActor
): Promise<LiveView[]> {
  assertAdmin(actor);
  return db.select().from(liveSessions).orderBy(desc(liveSessions.startsAt)).limit(100);
}

/** No ar agora; se nao houver, a proxima da agenda. */
export async function getCurrentLive(
  db: Database,
  now: Date = new Date()
): Promise<LiveView | null> {
  const [onAir, [next]] = await Promise.all([
    db.select().from(liveSessions).where(eq(liveSessions.status, "live")).limit(1),
    db
      .select()
      .from(liveSessions)
      .where(
        and(
          eq(liveSessions.status, "scheduled"),
          gt(liveSessions.startsAt, new Date(now.getTime() - LATE_START_MS))
        )
      )
      .orderBy(asc(liveSessions.startsAt))
      .limit(1),
  ]);
  return onAir[0] ?? next ?? null;
}

/** A ultima que passou do horario sem ninguem abrir a sala. */
export async function getMissedLive(
  db: Database,
  now: Date = new Date()
): Promise<LiveView | null> {
  const [missed] = await db
    .select()
    .from(liveSessions)
    .where(
      and(
        eq(liveSessions.status, "scheduled"),
        lte(liveSessions.startsAt, new Date(now.getTime() - LATE_START_MS))
      )
    )
    .orderBy(desc(liveSessions.startsAt))
    .limit(1);
  return missed ?? null;
}

export async function listReplays(db: Database): Promise<LiveView[]> {
  return db
    .select()
    .from(liveSessions)
    .where(
      and(eq(liveSessions.status, "ended"), isNotNull(liveSessions.youtubeId))
    )
    .orderBy(desc(liveSessions.startsAt))
    .limit(50);
}

export async function hasLiveReminder(
  db: Database,
  userId: string,
  liveId: string
): Promise<boolean> {
  const rows = await db
    .select({ liveId: liveReminders.liveSessionId })
    .from(liveReminders)
    .where(
      and(
        eq(liveReminders.liveSessionId, liveId),
        eq(liveReminders.userId, userId)
      )
    )
    .limit(1);
  return rows.length > 0;
}

export async function setLiveReminder(
  db: Database,
  userId: string,
  liveId: string,
  remind: boolean,
  now: Date = new Date()
): Promise<void> {
  if (!remind) {
    await db
      .delete(liveReminders)
      .where(
        and(
          eq(liveReminders.liveSessionId, liveId),
          eq(liveReminders.userId, userId)
        )
      );
    return;
  }
  const live = await requireLive(db, liveId);
  if (live.status !== "scheduled") {
    throw new LiveError("CONFLICT", 409, "Essa live já começou.");
  }
  await db
    .insert(liveReminders)
    .values({ liveSessionId: liveId, userId, createdAt: now })
    .onConflictDoNothing();
}

export async function listReminderRecipients(
  db: Database,
  liveId: string
): Promise<{ userId: string; email: string; name: string }[]> {
  return db
    .select({
      userId: users.id,
      email: users.email,
      name: sql<string>`coalesce(${profiles.displayName}, ${users.name})`,
    })
    .from(liveReminders)
    .innerJoin(users, eq(users.id, liveReminders.userId))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(
      and(
        eq(liveReminders.liveSessionId, liveId),
        eq(users.emailVerified, true),
        sql`NOT EXISTS (SELECT 1 FROM suspensions s WHERE s.user_id = ${users.id} AND s.active = 1)`
      )
    )
    .orderBy(asc(liveReminders.createdAt), asc(liveReminders.userId));
}

/** Depois do envio: reabrir a sala nao manda o mesmo e-mail de novo. */
export async function clearLiveReminders(
  db: Database,
  liveId: string,
  userIds: readonly string[]
): Promise<void> {
  // O D1 aceita ate 100 parametros por consulta.
  for (let i = 0; i < userIds.length; i += 50) {
    await db
      .delete(liveReminders)
      .where(
        and(
          eq(liveReminders.liveSessionId, liveId),
          inArray(liveReminders.userId, userIds.slice(i, i + 50))
        )
      );
  }
}

export interface LiveMessageView {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: Date;
}

/** Ultimas mensagens, da mais antiga para a mais nova. */
export async function listLiveMessages(
  db: Database,
  liveId: string
): Promise<LiveMessageView[]> {
  const rows = await db
    .select({
      id: liveChatMessages.id,
      authorId: liveChatMessages.authorId,
      authorName: sql<string>`coalesce(${profiles.displayName}, 'Membro')`,
      body: liveChatMessages.body,
      createdAt: liveChatMessages.createdAt,
    })
    .from(liveChatMessages)
    .leftJoin(profiles, eq(profiles.userId, liveChatMessages.authorId))
    .where(
      and(
        eq(liveChatMessages.liveSessionId, liveId),
        sql`NOT EXISTS (SELECT 1 FROM suspensions s WHERE s.user_id = ${liveChatMessages.authorId} AND s.active = 1)`
      )
    )
    .orderBy(desc(liveChatMessages.createdAt), desc(liveChatMessages.id))
    .limit(LIVE_CHAT_WINDOW);
  return rows.reverse();
}

export async function postLiveMessage(
  db: Database,
  userId: string,
  liveId: string,
  rawBody: string,
  now: Date = new Date()
): Promise<{ id: string }> {
  const body = rawBody.trim();
  if (body.length === 0 || body.length > LIVE_MESSAGE_MAX) {
    throw new LiveError(
      "VALIDATION_ERROR",
      400,
      `A mensagem precisa ter de 1 a ${LIVE_MESSAGE_MAX} caracteres.`
    );
  }
  await requireOnAir(db, liveId);
  const id = crypto.randomUUID();
  await db.insert(liveChatMessages).values({
    id,
    liveSessionId: liveId,
    authorId: userId,
    body,
    createdAt: now,
  });
  return { id };
}

export async function deleteLiveMessage(
  db: Database,
  actor: LiveActor,
  messageId: string
): Promise<void> {
  const removed = await db
    .delete(liveChatMessages)
    .where(
      and(
        eq(liveChatMessages.id, messageId),
        ...(actor.role === "admin"
          ? []
          : [eq(liveChatMessages.authorId, actor.userId)])
      )
    )
    .returning({ id: liveChatMessages.id });
  if (removed.length === 0) {
    throw new LiveError("NOT_FOUND", 404, "Mensagem não encontrada.");
  }
}

export const LIVE_REACTIONS = ["laugh", "heart"] as const;
export type LiveReaction = (typeof LIVE_REACTIONS)[number];

export async function reactToLive(
  db: Database,
  liveId: string,
  reaction: LiveReaction,
  amount: number
): Promise<void> {
  const column =
    reaction === "laugh" ? liveSessions.laughCount : liveSessions.heartCount;
  const updated = await db
    .update(liveSessions)
    .set({
      [reaction === "laugh" ? "laughCount" : "heartCount"]: sql`${column} + ${amount}`,
    })
    .where(and(eq(liveSessions.id, liveId), eq(liveSessions.status, "live")))
    .returning({ id: liveSessions.id });
  if (updated.length === 0) {
    throw new LiveError("CONFLICT", 409, "Essa live não está no ar.");
  }
}

async function requireOnAir(db: Database, liveId: string): Promise<void> {
  const live = await requireLive(db, liveId);
  if (live.status !== "live") {
    throw new LiveError("CONFLICT", 409, "O chat só abre com a live no ar.");
  }
}
