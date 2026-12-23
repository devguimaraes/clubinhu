import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import { sessions, suspensions, users } from "@/db/schema";
import type { EmailSender } from "@/lib/seams/email-sender";
import type { CommunityActor } from "@/modules/community";
import { recordAccessLog } from "@/modules/compliance";
import { ModerationError } from "./errors";
import { escapeHtml } from "./html";

export const suspendUserInputSchema = z.object({
  targetUserId: z.string().trim().min(1, "Usuário alvo obrigatório."),
  reason: z
    .string()
    .trim()
    .min(5, "Informe um motivo claro com pelo menos 5 caracteres.")
    .max(500, "O motivo pode ter no máximo 500 caracteres."),
});

export type SuspendUserInput = z.input<typeof suspendUserInputSchema>;

export interface SuspendUserOptions {
  now?: Date;
  emailSender?: EmailSender;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export type SuspensionRecord = typeof suspensions.$inferSelect;

function assertAdmin(actor: CommunityActor): void {
  if (actor.role !== "admin") {
    throw new ModerationError(
      "FORBIDDEN",
      403,
      "Apenas administradores podem suspender ou reativar contas."
    );
  }
}

function isUniqueActiveSuspensionError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const msg = error.message.toLowerCase();
  return msg.includes("unique") && msg.includes("suspension");
}

export async function suspendUser(
  db: Database,
  actor: CommunityActor,
  rawInput: SuspendUserInput,
  options: SuspendUserOptions = {}
): Promise<{
  suspension: SuspensionRecord;
  invalidatedSessionsCount: number;
  notificationSent: boolean;
}> {
  assertAdmin(actor);

  const parsed = suspendUserInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ModerationError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Dados de suspensão inválidos."
    );
  }

  const { targetUserId, reason } = parsed.data;
  const now = options.now ?? new Date();

  if (targetUserId === actor.userId) {
    throw new ModerationError(
      "INVALID_OPERATION",
      400,
      "Você não pode suspender a própria conta."
    );
  }

  const [targetUser] = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.id, targetUserId))
    .limit(1);

  if (!targetUser) {
    throw new ModerationError("NOT_FOUND", 404, "Usuário não encontrado.");
  }

  const [existingActive] = await db
    .select({ id: suspensions.id })
    .from(suspensions)
    .where(
      and(eq(suspensions.userId, targetUserId), eq(suspensions.active, true))
    )
    .limit(1);

  if (existingActive) {
    throw new ModerationError(
      "CONFLICT",
      409,
      "Este usuário já está com a conta suspensa."
    );
  }

  const existingSessions = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(eq(sessions.userId, targetUserId));

  const suspensionId = crypto.randomUUID();
  let created: SuspensionRecord | undefined;

  try {
    const [insertResult] = await db.batch([
      db
        .insert(suspensions)
        .values({
          id: suspensionId,
          userId: targetUserId,
          suspendedByAdminId: actor.userId,
          reason,
          active: true,
          revokedAt: null,
          createdAt: now,
        })
        .returning(),
      db.delete(sessions).where(eq(sessions.userId, targetUserId)),
    ]);
    created = insertResult[0];
  } catch (error) {
    if (isUniqueActiveSuspensionError(error)) {
      throw new ModerationError(
        "CONFLICT",
        409,
        "Este usuário já está com a conta suspensa."
      );
    }
    throw error;
  }

  if (!created) {
    throw new Error("Failed to create suspension");
  }

  await recordAccessLog(db, {
    userId: actor.userId,
    action: "moderation.user.suspended",
    ipAddress: options.ipAddress ?? null,
    userAgent: options.userAgent ?? null,
    metadata: {
      suspensionId: created.id,
      targetUserId,
      invalidatedSessionsCount: existingSessions.length,
    },
    occurredAt: now,
  });

  let notificationSent = false;
  if (options.emailSender) {
    try {
      await options.emailSender.send({
        to: targetUser.email,
        subject: "Aviso sobre sua conta no Clubinhu",
        text: [
          `Olá, ${targetUser.name}.`,
          "",
          "Sua conta no Clubinhu foi suspensa temporariamente pela moderação.",
          `Motivo informado: ${reason}`,
          "",
          "Enquanto a suspensão estiver ativa, você ainda pode acessar suas opções de privacidade e exportação de dados em /conta/privacidade.",
        ].join("\n"),
        html: [
          `<p>Olá, ${escapeHtml(targetUser.name)}.</p>`,
          "<p>Sua conta no Clubinhu foi suspensa temporariamente pela moderação.</p>",
          `<p><strong>Motivo informado:</strong> ${escapeHtml(reason)}</p>`,
          "<p>Enquanto a suspensão estiver ativa, você ainda pode acessar suas opções de privacidade e exportação de dados em /conta/privacidade.</p>",
        ].join(""),
      });
      notificationSent = true;
    } catch {
      notificationSent = false;
    }
  }

  return {
    suspension: created,
    invalidatedSessionsCount: existingSessions.length,
    notificationSent,
  };
}

export async function revokeUserSuspension(
  db: Database,
  actor: CommunityActor,
  targetUserId: string,
  options: {
    now?: Date;
    ipAddress?: string | null;
    userAgent?: string | null;
  } = {}
): Promise<SuspensionRecord> {
  assertAdmin(actor);

  const now = options.now ?? new Date();
  const [updated] = await db
    .update(suspensions)
    .set({
      active: false,
      revokedAt: now,
    })
    .where(
      and(eq(suspensions.userId, targetUserId), eq(suspensions.active, true))
    )
    .returning();

  if (!updated) {
    throw new ModerationError(
      "NOT_FOUND",
      404,
      "Nenhuma suspensão ativa encontrada para este usuário."
    );
  }

  await recordAccessLog(db, {
    userId: actor.userId,
    action: "moderation.user.unsuspended",
    ipAddress: options.ipAddress ?? null,
    userAgent: options.userAgent ?? null,
    metadata: {
      suspensionId: updated.id,
      targetUserId,
    },
    occurredAt: now,
  });

  return updated;
}
