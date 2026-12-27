import { and, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import {
  REPORT_REASON_CATEGORIES,
  REPORTABLE_TYPES,
  type PrivateReportType,
  type ReportableType,
  type ReportReasonCategory,
  type ReportStatus,
} from "@/db/constants";
import {
  comments,
  conversations,
  directMessages,
  goals,
  messageReports,
  posts,
  profiles,
  projects,
  reports,
} from "@/db/schema";
import type { EmailSender } from "@/lib/seams/email-sender";
import {
  type CommunityActor,
  CommunityError,
  deleteComment,
  deletePost,
} from "@/modules/community";
import { recordAccessLog } from "@/modules/compliance";
import { readGoalForReport, removeGoal } from "@/modules/goals";
import { removeMessage } from "@/modules/messages";
import { ModerationError } from "./errors";
import { escapeHtml } from "./html";

export const createReportInputSchema = z.object({
  targetType: z.enum(REPORTABLE_TYPES),
  targetId: z.string().trim().min(1, "Alvo da denúncia obrigatório."),
  reasonCategory: z.enum(REPORT_REASON_CATEGORIES),
  details: z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) => {
      if (typeof value !== "string") {
        return null;
      }
      const trimmed = value.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine((value) => value === null || value.length <= 1000, {
      message: "Os detalhes podem ter no máximo 1.000 caracteres.",
    }),
});

export type CreateReportInput = z.input<typeof createReportInputSchema>;

export const resolveReportInputSchema = z.object({
  resolution: z.enum(["resolved_removed", "resolved_dismissed"]),
});

export type ResolveReportInput = z.input<typeof resolveReportInputSchema>;

export const listReportsParamsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type ListReportsParams = z.input<typeof listReportsParamsSchema>;

export interface CreateReportOptions {
  now?: Date;
  emailSender?: EmailSender;
  adminAlertEmail?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface ReportRecord {
  id: string;
  reporterUserId: string | null;
  targetType: ReportableType;
  targetId: string;
  reasonCategory: ReportReasonCategory;
  details: string | null;
  status: ReportStatus;
  resolvedByAdminId: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
}

export interface OpenReportView extends ReportRecord {
  targetPreview: string | null;
  targetExists: boolean;
  targetAuthorHandle: string | null;
  /** Onde ler no contexto. Mensagem e meta sao fechadas, inclusive para o Admin. */
  targetPostId: string | null;
}

function assertAdmin(actor: CommunityActor): void {
  if (actor.role !== "admin") {
    throw new ModerationError(
      "FORBIDDEN",
      403,
      "Apenas administradores podem gerenciar denúncias."
    );
  }
}

/** So quem recebeu denuncia: o Admin e estranhos nem sabem que ela existe. */
async function findReceivedMessage(
  db: Database,
  userId: string,
  messageId: string
) {
  const [message] = await db
    .select({ body: directMessages.body, authorId: directMessages.authorId })
    .from(directMessages)
    .innerJoin(
      conversations,
      eq(conversations.id, directMessages.conversationId)
    )
    .where(
      and(
        eq(directMessages.id, messageId),
        ne(directMessages.authorId, userId),
        or(
          eq(conversations.firstUserId, userId),
          eq(conversations.secondUserId, userId)
        )
      )
    )
    .limit(1);
  return message ?? null;
}

async function findReportedProfile(
  db: Database,
  reporterId: string,
  userId: string
): Promise<{ authorId: string; body: string }> {
  const [profile] = await db
    .select({
      displayName: profiles.displayName,
      handle: profiles.handle,
      bio: profiles.bio,
    })
    .from(profiles)
    .where(and(eq(profiles.userId, userId), ne(profiles.userId, reporterId)))
    .limit(1);
  if (!profile) {
    throw new ModerationError("NOT_FOUND", 404, "Perfil não encontrado.");
  }
  return {
    authorId: userId,
    body: [`${profile.displayName} (@${profile.handle})`, profile.bio]
      .filter(Boolean)
      .join("\n"),
  };
}

/**
 * O texto que vai copiado na denuncia: ou so algumas pessoas o veem, ou, como
 * no perfil, quem escreveu pode trocar antes de o Admin ler.
 */
async function readPrivateTarget(
  db: Database,
  reporterId: string,
  targetType: PrivateReportType,
  targetId: string
): Promise<{ authorId: string; body: string }> {
  if (targetType === "profile") {
    return findReportedProfile(db, reporterId, targetId);
  }
  if (targetType === "goal") {
    const goal = await readGoalForReport(db, reporterId, targetId);
    if (!goal) {
      throw new ModerationError("NOT_FOUND", 404, "Meta não encontrada.");
    }
    return { authorId: goal.authorId, body: goal.text };
  }
  const message = await findReceivedMessage(db, reporterId, targetId);
  if (!message) {
    throw new ModerationError("NOT_FOUND", 404, "Mensagem não encontrada.");
  }
  return message;
}

const TARGET_LABELS: Record<ReportableType, string> = {
  post: "post",
  comment: "comentário",
  message: "mensagem direta",
  goal: "meta",
  profile: "perfil",
};

export async function createReport(
  db: Database,
  reporterUserId: string,
  rawInput: CreateReportInput,
  options: CreateReportOptions = {}
): Promise<{ report: ReportRecord; alertSent: boolean }> {
  const now = options.now ?? new Date();
  const parsed = createReportInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ModerationError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Dados da denúncia inválidos."
    );
  }

  const { targetType, targetId, reasonCategory, details } = parsed.data;

  const base = {
    id: crypto.randomUUID(),
    reporterUserId,
    reasonCategory,
    details,
    status: "open" as const,
    resolvedByAdminId: null,
    resolvedAt: null,
    createdAt: now,
  };
  const created: ReportRecord = { ...base, targetType, targetId };

  if (targetType !== "post" && targetType !== "comment") {
    const target = await readPrivateTarget(
      db,
      reporterUserId,
      targetType,
      targetId
    );
    await db.insert(messageReports).values({
      ...base,
      targetType,
      messageId: targetId,
      authorUserId: target.authorId,
      body: target.body,
    });
  } else {
    const table = targetType === "post" ? posts : comments;
    const [target] = await db
      .select({ deletedAt: table.deletedAt })
      .from(table)
      .where(eq(table.id, targetId))
      .limit(1);
    if (!target || target.deletedAt !== null) {
      throw new ModerationError(
        "NOT_FOUND",
        404,
        targetType === "post"
          ? "Post não encontrado."
          : "Comentário não encontrado."
      );
    }
    await db.insert(reports).values({ ...base, targetType, targetId });
  }

  await recordAccessLog(db, {
    userId: reporterUserId,
    action: "moderation.report.created",
    ipAddress: options.ipAddress ?? null,
    userAgent: options.userAgent ?? null,
    metadata: {
      reportId: created.id,
      targetType,
      targetId,
      reasonCategory,
    },
    occurredAt: now,
  });

  // Alerta por e-mail ao Admin (best-effort: nunca bloqueia a denuncia nem vaza segredos).
  let alertSent = false;
  if (options.emailSender && options.adminAlertEmail) {
    try {
      const targetLabel = TARGET_LABELS[targetType];
      const safeDetails = details ? escapeHtml(details) : "Sem detalhes adicionais.";
      await options.emailSender.send({
        to: options.adminAlertEmail,
        subject: `[O Grupinho] Nova denúncia (${reasonCategory})`,
        text: [
          "Uma nova denúncia foi registrada no Grupinho.",
          `Tipo: ${targetLabel}`,
          `Motivo: ${reasonCategory}`,
          `ID da denúncia: ${created.id}`,
          `Detalhes: ${details ?? "Sem detalhes adicionais."}`,
        ].join("\n"),
        html: [
          "<p>Uma nova denúncia foi registrada no Grupinho.</p>",
          "<ul>",
          `<li><strong>Tipo:</strong> ${escapeHtml(targetLabel)}</li>`,
          `<li><strong>Motivo:</strong> ${escapeHtml(reasonCategory)}</li>`,
          `<li><strong>ID da denúncia:</strong> ${escapeHtml(created.id)}</li>`,
          `<li><strong>Detalhes:</strong> ${safeDetails}</li>`,
          "</ul>",
        ].join(""),
      });
      alertSent = true;
    } catch {
      alertSent = false;
    }
  }

  return { report: created, alertSent };
}

export async function listOpenReports(
  db: Database,
  actor: CommunityActor,
  rawParams: ListReportsParams = {}
): Promise<OpenReportView[]> {
  assertAdmin(actor);

  const parsed = listReportsParamsSchema.safeParse(rawParams);
  if (!parsed.success) {
    throw new ModerationError(
      "VALIDATION_ERROR",
      400,
      "Parâmetros de listagem inválidos."
    );
  }

  const { limit, offset } = parsed.data;
  // As duas filas viram uma so, da mais nova para a mais antiga.
  const [contentRows, messageRows] = await Promise.all([
    db
      .select()
      .from(reports)
      .where(eq(reports.status, "open"))
      .orderBy(desc(reports.createdAt))
      .limit(offset + limit),
    db
      .select({
        report: messageReports,
        messageId: directMessages.id,
        goalId: goals.id,
        handle: profiles.handle,
      })
      .from(messageReports)
      .leftJoin(directMessages, eq(directMessages.id, messageReports.messageId))
      .leftJoin(goals, eq(goals.id, messageReports.messageId))
      .leftJoin(profiles, eq(profiles.userId, messageReports.authorUserId))
      .where(eq(messageReports.status, "open"))
      .orderBy(desc(messageReports.createdAt))
      .limit(offset + limit),
  ]);
  const messageViews = messageRows.map(
    ({ report, messageId, goalId, handle }): OpenReportView => ({
      id: report.id,
      reporterUserId: report.reporterUserId,
      targetType: report.targetType,
      targetId: report.messageId,
      reasonCategory: report.reasonCategory,
      details: report.details,
      status: report.status,
      resolvedByAdminId: report.resolvedByAdminId,
      resolvedAt: report.resolvedAt,
      createdAt: report.createdAt,
      targetExists:
        report.targetType === "profile"
          ? handle !== null
          : messageId !== null || goalId !== null,
      targetPreview: report.body,
      targetAuthorHandle: handle,
      targetPostId: null,
    })
  );
  const postIds = Array.from(
    new Set(contentRows.filter((r) => r.targetType === "post").map((r) => r.targetId))
  );
  const commentIds = Array.from(
    new Set(
      contentRows.filter((r) => r.targetType === "comment").map((r) => r.targetId)
    )
  );

  const [postRows, commentRows] = await Promise.all([
    postIds.length > 0
      ? db
          .select({
            id: posts.id,
            // O nome do projeto tambem pode ser o motivo da denuncia.
            body: sql<string>`coalesce(${projects.title} || char(10), '') || ${posts.body}`,
            deletedAt: posts.deletedAt,
            postId: posts.id,
            handle: profiles.handle,
          })
          .from(posts)
          .leftJoin(projects, eq(projects.postId, posts.id))
          .leftJoin(profiles, eq(profiles.userId, posts.authorId))
          .where(inArray(posts.id, postIds))
      : Promise.resolve([]),
    commentIds.length > 0
      ? db
          .select({
            id: comments.id,
            body: comments.body,
            deletedAt: comments.deletedAt,
            postId: comments.postId,
            handle: profiles.handle,
          })
          .from(comments)
          .leftJoin(profiles, eq(profiles.userId, comments.authorId))
          .where(inArray(comments.id, commentIds))
      : Promise.resolve([]),
  ]);

  const postMap = new Map(postRows.map((p) => [p.id, p]));
  const commentMap = new Map(commentRows.map((c) => [c.id, c]));

  const contentViews = contentRows.map((row): OpenReportView => {
    const target =
      row.targetType === "post"
        ? postMap.get(row.targetId)
        : commentMap.get(row.targetId);
    const exists = Boolean(target && target.deletedAt === null);
    return {
      ...row,
      targetExists: exists,
      targetPreview: exists && target ? target.body.slice(0, 200) : null,
      targetAuthorHandle: target?.handle ?? null,
      targetPostId: exists && target ? target.postId : null,
    };
  });
  return [...contentViews, ...messageViews]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(offset, offset + limit);
}

type ReportResolution = z.output<typeof resolveReportInputSchema>["resolution"];

interface ResolvedReport {
  report: ReportRecord;
  contentRemoved: boolean;
}

/** Nulo quando a denuncia e de Post ou comentario, que fica em outra tabela. */
async function resolvePrivateReport(
  db: Database,
  reportId: string,
  resolution: ReportResolution,
  adminId: string,
  now: Date
): Promise<ResolvedReport | null> {
  const [existing] = await db
    .select()
    .from(messageReports)
    .where(eq(messageReports.id, reportId))
    .limit(1);
  if (!existing) {
    return null;
  }
  if (existing.targetType === "profile" && resolution === "resolved_removed") {
    throw new ModerationError(
      "VALIDATION_ERROR",
      400,
      "Perfil não se remove pela denúncia. Suspenda a conta em Membros."
    );
  }
  // Apagar vem antes de fechar: se falhar, a denuncia continua na fila.
  const contentRemoved =
    existing.status === "open" &&
    resolution === "resolved_removed" &&
    (await (existing.targetType === "goal" ? removeGoal : removeMessage)(
      db,
      existing.messageId
    ));
  const [updated] = await db
    .update(messageReports)
    .set({
      status: resolution,
      resolvedByAdminId: adminId,
      resolvedAt: now,
      // Arquivada, a copia nao tem mais motivo para existir.
      ...(resolution === "resolved_dismissed" ? { body: "" } : {}),
    })
    .where(
      and(eq(messageReports.id, reportId), eq(messageReports.status, "open"))
    )
    .returning();
  if (!updated) {
    throw new ModerationError(
      "CONFLICT",
      409,
      "Esta denúncia já foi resolvida anteriormente."
    );
  }

  return {
    report: {
      id: updated.id,
      reporterUserId: updated.reporterUserId,
      targetType: updated.targetType,
      targetId: updated.messageId,
      reasonCategory: updated.reasonCategory,
      details: updated.details,
      status: updated.status,
      resolvedByAdminId: updated.resolvedByAdminId,
      resolvedAt: updated.resolvedAt,
      createdAt: updated.createdAt,
    },
    contentRemoved,
  };
}

export async function countOpenReports(db: Database): Promise<number> {
  const [content, messages] = await Promise.all([
    db.$count(reports, eq(reports.status, "open")),
    db.$count(messageReports, eq(messageReports.status, "open")),
  ]);
  return content + messages;
}

async function resolveContentReport(
  db: Database,
  reportId: string,
  resolution: ReportResolution,
  adminId: string,
  now: Date
): Promise<ResolvedReport> {
  const [existing] = await db
    .select()
    .from(reports)
    .where(eq(reports.id, reportId))
    .limit(1);

  if (!existing) {
    throw new ModerationError("NOT_FOUND", 404, "Denúncia não encontrada.");
  }

  if (existing.status !== "open") {
    throw new ModerationError(
      "CONFLICT",
      409,
      "Esta denúncia já foi resolvida anteriormente."
    );
  }

  const [updated] = await db
    .update(reports)
    .set({
      status: resolution,
      resolvedByAdminId: adminId,
      resolvedAt: now,
    })
    .where(and(eq(reports.id, reportId), eq(reports.status, "open")))
    .returning();

  if (!updated) {
    throw new ModerationError(
      "CONFLICT",
      409,
      "Esta denúncia já foi resolvida anteriormente."
    );
  }

  let contentRemoved = false;
  if (resolution === "resolved_removed") {
    try {
      if (existing.targetType === "post") {
        await deletePost(
          db,
          { userId: adminId, role: "admin" },
          existing.targetId,
          now
        );
      } else {
        await deleteComment(
          db,
          { userId: adminId, role: "admin" },
          existing.targetId,
          now
        );
      }
      contentRemoved = true;
    } catch (error) {
      if (error instanceof CommunityError && error.code === "NOT_FOUND") {
        // Conteudo ja havia sido removido pelo autor ou por outra denuncia.
        contentRemoved = false;
      } else {
        // Erro transitorio: reabre a denuncia para nao mascarar falha na remocao.
        await db
          .update(reports)
          .set({
            status: "open",
            resolvedByAdminId: null,
            resolvedAt: null,
          })
          .where(
            and(
              eq(reports.id, reportId),
              eq(reports.status, resolution)
            )
          );
        throw error;
      }
    }
  }

  return { report: updated, contentRemoved };
}

export async function resolveReport(
  db: Database,
  actor: CommunityActor,
  reportId: string,
  rawInput: ResolveReportInput,
  options: {
    now?: Date;
    ipAddress?: string | null;
    userAgent?: string | null;
  } = {}
): Promise<ReportRecord> {
  assertAdmin(actor);

  const parsed = resolveReportInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ModerationError(
      "VALIDATION_ERROR",
      400,
      "Resolução inválida."
    );
  }

  const now = options.now ?? new Date();
  const { resolution } = parsed.data;
  const { report, contentRemoved } =
    (await resolvePrivateReport(db, reportId, resolution, actor.userId, now)) ??
    (await resolveContentReport(db, reportId, resolution, actor.userId, now));

  await recordAccessLog(db, {
    userId: actor.userId,
    action: "moderation.report.resolved",
    ipAddress: options.ipAddress ?? null,
    userAgent: options.userAgent ?? null,
    metadata: {
      reportId: report.id,
      resolution,
      targetType: report.targetType,
      targetId: report.targetId,
      contentRemoved,
    },
    occurredAt: now,
  });

  return report;
}
