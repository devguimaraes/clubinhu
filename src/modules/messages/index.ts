import { and, desc, eq, inArray, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import { MESSAGE_MAX } from "@/db/constants";
import { notSuspended } from "@/db/filters";
import {
  conversations,
  directMessages,
  memberBlocks,
} from "@/db/schema";
import { findActiveMembers } from "@/modules/identity";
import { MessageError } from "./errors";

export { MessageError, type MessageErrorCode } from "./errors";

/** Quanto da ultima mensagem vai para a lista de conversas. */
const PREVIEW_MAX = 160;
/** Quantas mensagens a conversa carrega de cada vez. */
export const MESSAGE_WINDOW = 50;

const bodySchema = z
  .string()
  .trim()
  .min(1, "Escreva a mensagem antes de enviar.")
  .max(MESSAGE_MAX, "A mensagem pode ter no máximo 2.000 caracteres.");

export interface DirectMessageView {
  id: string;
  authorId: string;
  body: string;
  createdAt: Date;
}

export interface ConversationSummary {
  id: string;
  member: {
    userId: string;
    handle: string;
    displayName: string;
    avatarMediaId: string | null;
  };
  lastMessage: { body: string; at: Date; isOwn: boolean };
  isUnread: boolean;
}

export interface ConversationRoom {
  /** Sobe a cada mudanca. Zero quando ninguem escreveu ainda. */
  revision: number;
  /** Da mais antiga para a mais nova. */
  messages: DirectMessageView[];
  hasOlder: boolean;
  blockedByMe: boolean;
  /** Falso tambem quando o bloqueio veio do outro lado, sem dizer de quem. */
  canWrite: boolean;
}

export interface UnreadMessages {
  /** Conversas com mensagem nova, e nao mensagens. */
  count: number;
  /** De quem e a mais recente, e quando chegou. */
  from: string | null;
  lastAt: number | null;
}

function orderPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

function ofPair(a: string, b: string) {
  const [first, second] = orderPair(a, b);
  return and(
    eq(conversations.firstUserId, first),
    eq(conversations.secondUserId, second)
  );
}

/** As conversas de uma pessoa, ja com o outro lado e ate onde ela leu. */
const conversationsOf = (userId: string) => sql`
  SELECT id, second_user_id AS other_id, coalesce(first_seen_at, 0) AS seen_at
  FROM conversations WHERE first_user_id = ${userId}
  UNION ALL
  SELECT id, first_user_id, coalesce(second_seen_at, 0)
  FROM conversations WHERE second_user_id = ${userId}
`;

async function findConversation(db: Database, a: string, b: string) {
  const [row] = await db
    .select({ id: conversations.id, revision: conversations.revision })
    .from(conversations)
    .where(ofPair(a, b))
    .limit(1);
  return row ?? null;
}

export async function hasConversation(
  db: Database,
  userId: string,
  otherId: string
): Promise<boolean> {
  return (await findConversation(db, userId, otherId)) !== null;
}

/** Quem bloqueou quem, olhando do lado de `userId`. */
async function readBlocks(db: Database, userId: string, otherId: string) {
  const rows = await db
    .select({ blockerId: memberBlocks.blockerId })
    .from(memberBlocks)
    .where(
      or(
        and(
          eq(memberBlocks.blockerId, userId),
          eq(memberBlocks.blockedId, otherId)
        ),
        and(
          eq(memberBlocks.blockerId, otherId),
          eq(memberBlocks.blockedId, userId)
        )
      )
    );
  return {
    byMe: rows.some((row) => row.blockerId === userId),
    any: rows.length > 0,
  };
}

/** So o bloqueio que partiu desta pessoa: o do outro lado ela nao fica sabendo. */
export async function hasBlockedMember(
  db: Database,
  userId: string,
  otherId: string
): Promise<boolean> {
  return (await readBlocks(db, userId, otherId)).byMe;
}

/** Vale nos dois sentidos, sem dizer de quem partiu. */
export async function isBlockedBetween(
  db: Database,
  userId: string,
  otherId: string
): Promise<boolean> {
  return (await readBlocks(db, userId, otherId)).any;
}

/** Os dois lados precisam de carteirinha: e ela que diz com quem se fala. */
async function assertCanMeet(
  db: Database,
  userId: string,
  otherId: string
): Promise<void> {
  const active = await findActiveMembers(db, [userId, otherId]);
  if (!active.has(userId)) {
    throw new MessageError(
      "FORBIDDEN",
      403,
      "Faça a sua carteirinha antes de mandar mensagem."
    );
  }
  if (!active.has(otherId)) {
    throw new MessageError(
      "NOT_FOUND",
      404,
      "Esta pessoa não está no Grupinho agora."
    );
  }
}

const bumpRevision = (db: Database, a: string, b: string) =>
  db
    .update(conversations)
    .set({ revision: sql`${conversations.revision} + 1` })
    .where(ofPair(a, b));

/** A primeira mensagem cria a conversa. */
export async function sendMessage(
  db: Database,
  authorId: string,
  recipientId: string,
  rawBody: string,
  now: Date = new Date()
): Promise<DirectMessageView> {
  const parsed = bodySchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new MessageError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Confira a mensagem."
    );
  }
  if (authorId === recipientId) {
    throw new MessageError(
      "VALIDATION_ERROR",
      400,
      "Escolha outra pessoa para conversar."
    );
  }
  const [, blocks] = await Promise.all([
    assertCanMeet(db, authorId, recipientId),
    readBlocks(db, authorId, recipientId),
  ]);
  if (blocks.any) {
    throw new MessageError(
      "FORBIDDEN",
      403,
      blocks.byMe
        ? "Desbloqueie a pessoa para escrever de novo."
        : "Não dá para mandar mensagem para esta pessoa."
    );
  }

  const [firstUserId, secondUserId] = orderPair(authorId, recipientId);
  const message: DirectMessageView = {
    id: crypto.randomUUID(),
    authorId,
    body: parsed.data,
    createdAt: now,
  };
  await db.batch([
    db
      .insert(conversations)
      .values({
        id: crypto.randomUUID(),
        firstUserId,
        secondUserId,
        createdAt: now,
      })
      .onConflictDoNothing(),
    db.insert(directMessages).values({
      ...message,
      conversationId: sql`(SELECT id FROM conversations WHERE first_user_id = ${firstUserId} AND second_user_id = ${secondUserId})`,
    }),
    // Quem responde ja leu o que veio antes.
    db
      .update(conversations)
      .set({
        revision: sql`${conversations.revision} + 1`,
        ...(authorId === firstUserId
          ? { firstSeenAt: now }
          : { secondSeenAt: now }),
      })
      .where(ofPair(authorId, recipientId)),
  ]);
  return message;
}

/** Apaga para os dois. Sem `authorId`, vale para qualquer autor (denuncia). */
export async function removeMessage(
  db: Database,
  messageId: string,
  authorId?: string
): Promise<boolean> {
  const target = and(
    eq(directMessages.id, messageId),
    authorId ? eq(directMessages.authorId, authorId) : undefined
  );
  // A versao sobe antes: depois de apagar nao da mais para achar a conversa.
  const [, removed] = await db.batch([
    db
      .update(conversations)
      .set({ revision: sql`${conversations.revision} + 1` })
      .where(
        inArray(
          conversations.id,
          db
            .select({ id: directMessages.conversationId })
            .from(directMessages)
            .where(target)
        )
      ),
    db
      .delete(directMessages)
      .where(target)
      .returning({ id: directMessages.id }),
  ]);
  return removed.length > 0;
}

export async function deleteOwnMessage(
  db: Database,
  userId: string,
  messageId: string
): Promise<void> {
  if (!(await removeMessage(db, messageId, userId))) {
    throw new MessageError("NOT_FOUND", 404, "Mensagem não encontrada.");
  }
}

function readWindow(
  db: Database,
  conversationId: string,
  before?: { at: Date; id: string }
) {
  return db
    .select({
      id: directMessages.id,
      authorId: directMessages.authorId,
      body: directMessages.body,
      createdAt: directMessages.createdAt,
    })
    .from(directMessages)
    .where(
      and(
        eq(directMessages.conversationId, conversationId),
        before
          ? or(
              lt(directMessages.createdAt, before.at),
              and(
                eq(directMessages.createdAt, before.at),
                lt(directMessages.id, before.id)
              )
            )
          : undefined
      )
    )
    .orderBy(desc(directMessages.createdAt), desc(directMessages.id))
    .limit(MESSAGE_WINDOW + 1);
}

function toWindow(rows: DirectMessageView[]) {
  return {
    messages: rows.slice(0, MESSAGE_WINDOW).reverse(),
    hasOlder: rows.length > MESSAGE_WINDOW,
  };
}

type ConversationRow = Awaited<ReturnType<typeof findConversation>>;

async function readRoom(
  db: Database,
  userId: string,
  otherId: string,
  conversation: ConversationRow
): Promise<ConversationRoom> {
  const [rows, blocks] = await Promise.all([
    conversation ? readWindow(db, conversation.id) : Promise.resolve([]),
    readBlocks(db, userId, otherId),
  ]);
  return {
    revision: conversation?.revision ?? 0,
    ...toWindow(rows),
    blockedByMe: blocks.byMe,
    canWrite: !blocks.any,
  };
}

export async function getRoom(
  db: Database,
  userId: string,
  otherId: string
): Promise<ConversationRoom> {
  const conversation = await findConversation(db, userId, otherId);
  return readRoom(db, userId, otherId, conversation);
}

/** Nulo quando nada mudou desde `knownRevision`: uma linha lida, e so. */
export async function getRoomSince(
  db: Database,
  userId: string,
  otherId: string,
  knownRevision: number
): Promise<ConversationRoom | null> {
  const conversation = await findConversation(db, userId, otherId);
  return (conversation?.revision ?? 0) === knownRevision
    ? null
    : readRoom(db, userId, otherId, conversation);
}

export async function listOlderMessages(
  db: Database,
  userId: string,
  otherId: string,
  before: { at: Date; id: string }
): Promise<{ messages: DirectMessageView[]; hasOlder: boolean }> {
  const conversation = await findConversation(db, userId, otherId);
  return conversation
    ? toWindow(await readWindow(db, conversation.id, before))
    : { messages: [], hasOlder: false };
}

/** Nunca volta no tempo: duas abas abertas nao desfazem a leitura. */
export async function markConversationSeen(
  db: Database,
  userId: string,
  otherId: string,
  until: Date
): Promise<void> {
  const column =
    userId < otherId ? conversations.firstSeenAt : conversations.secondSeenAt;
  const seen = sql`max(coalesce(${column}, 0), ${until.getTime()})`;
  await db
    .update(conversations)
    .set(userId < otherId ? { firstSeenAt: seen } : { secondSeenAt: seen })
    .where(ofPair(userId, otherId));
}

export async function listConversations(
  db: Database,
  userId: string,
  { limit, offset }: { limit: number; offset: number }
): Promise<{ items: ConversationSummary[]; hasMore: boolean }> {
  const rows = await db.all<{
    id: string;
    other_id: string;
    handle: string;
    display_name: string;
    avatar: string | null;
    body: string;
    author_id: string;
    created_at: number;
    unread: number;
  }>(sql`
    SELECT c.id, c.other_id, p.handle, p.display_name, p.avatar_media_id AS avatar,
      substr(m.body, 1, ${PREVIEW_MAX}) AS body, m.author_id, m.created_at,
      EXISTS (
        SELECT 1 FROM direct_messages n
        WHERE n.conversation_id = c.id AND n.author_id <> ${userId}
          AND n.created_at > c.seen_at
      ) AS unread
    FROM (${conversationsOf(userId)}) c
    JOIN profiles p ON p.user_id = c.other_id
    JOIN direct_messages m ON m.id = (
      SELECT id FROM direct_messages
      WHERE conversation_id = c.id
      ORDER BY created_at DESC, id DESC LIMIT 1
    )
    WHERE ${notSuspended("c.other_id")}
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT ${limit + 1} OFFSET ${offset}
  `);
  return {
    items: rows.slice(0, limit).map((row) => ({
      id: row.id,
      member: {
        userId: row.other_id,
        handle: row.handle,
        displayName: row.display_name,
        avatarMediaId: row.avatar,
      },
      lastMessage: {
        body: row.body,
        at: new Date(Number(row.created_at)),
        isOwn: row.author_id === userId,
      },
      isUnread: Number(row.unread) === 1,
    })),
    hasMore: rows.length > limit,
  };
}

export async function getUnreadMessages(
  db: Database,
  userId: string
): Promise<UnreadMessages> {
  const [row] = await db.all<{
    total: number;
    last_at: number;
    display_name: string;
  }>(sql`
    SELECT count(*) OVER () AS total, u.last_at, p.display_name
    FROM (
      SELECT c.other_id, (
        SELECT max(m.created_at) FROM direct_messages m
        WHERE m.conversation_id = c.id AND m.author_id <> ${userId}
          AND m.created_at > c.seen_at
      ) AS last_at
      FROM (${conversationsOf(userId)}) c
    ) u
    JOIN profiles p ON p.user_id = u.other_id
    WHERE u.last_at IS NOT NULL AND ${notSuspended("u.other_id")}
    ORDER BY u.last_at DESC
    LIMIT 1
  `);
  return row
    ? {
        count: Number(row.total),
        from: row.display_name,
        lastAt: Number(row.last_at),
      }
    : { count: 0, from: null, lastAt: null };
}

/** Vale para as mensagens. Posts e comentarios continuam a vista dos dois. */
export async function setMemberBlocked(
  db: Database,
  userId: string,
  otherId: string,
  blocked: boolean,
  now: Date = new Date()
): Promise<void> {
  if (userId === otherId) {
    throw new MessageError(
      "VALIDATION_ERROR",
      400,
      "Não dá para bloquear a própria conta."
    );
  }
  if (blocked) {
    await assertCanMeet(db, userId, otherId);
  }
  await db.batch([
    blocked
      ? db
          .insert(memberBlocks)
          .values({ blockerId: userId, blockedId: otherId, createdAt: now })
          .onConflictDoNothing()
      : db
          .delete(memberBlocks)
          .where(
            and(
              eq(memberBlocks.blockerId, userId),
              eq(memberBlocks.blockedId, otherId)
            )
          ),
    // O outro lado, com a conversa aberta, descobre que nao pode mais escrever.
    bumpRevision(db, userId, otherId),
  ]);
}
