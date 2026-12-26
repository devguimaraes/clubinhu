import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import {
  REPORT_REASON_CATEGORIES,
  REPORT_TARGET_TYPES,
  type ReportReasonCategory,
  type ReportStatus,
  type ReportTargetType,
} from "@/db/constants";
import { comments, posts, projects, reports } from "@/db/schema";
import type { EmailSender } from "@/lib/seams/email-sender";
import {
  type CommunityActor,
  CommunityError,
  deleteComment,
  deletePost,
} from "@/modules/community";
import { recordAccessLog } from "@/modules/compliance";
import { ModerationError } from "./errors";
import { escapeHtml } from "./html";

export const createReportInputSchema = z.object({
  targetType: z.enum(REPORT_TARGET_TYPES),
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
  targetType: ReportTargetType;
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

  if (targetType === "post") {
    const [target] = await db
      .select({ id: posts.id, deletedAt: posts.deletedAt })
      .from(posts)
      .where(eq(posts.id, targetId))
      .limit(1);
    if (!target || target.deletedAt !== null) {
      throw new ModerationError("NOT_FOUND", 404, "Publicação não encontrada.");
    }
  } else {
    const [target] = await db
      .select({ id: comments.id, deletedAt: comments.deletedAt })
      .from(comments)
      .where(eq(comments.id, targetId))
      .limit(1);
    if (!target || target.deletedAt !== null) {
      throw new ModerationError("NOT_FOUND", 404, "Comentário não encontrado.");
    }
  }

  const id = crypto.randomUUID();
  const [created] = await db
    .insert(reports)
    .values({
      id,
      reporterUserId,
      targetType,
      targetId,
      reasonCategory,
      details,
      status: "open",
      resolvedByAdminId: null,
      resolvedAt: null,
      createdAt: now,
    })
    .returning();

  if (!created) {
    throw new Error("Failed to insert report");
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
      const targetLabel = targetType === "post" ? "publicação" : "comentário";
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

  const rows = await db
    .select()
    .from(reports)
    .where(eq(reports.status, "open"))
    .orderBy(desc(reports.createdAt))
    .limit(parsed.data.limit)
    .offset(parsed.data.offset);

  if (rows.length === 0) {
    return [];
  }

  const postIds = Array.from(
    new Set(rows.filter((r) => r.targetType === "post").map((r) => r.targetId))
  );
  const commentIds = Array.from(
    new Set(
      rows.filter((r) => r.targetType === "comment").map((r) => r.targetId)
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
          })
          .from(posts)
          .leftJoin(projects, eq(projects.postId, posts.id))
          .where(inArray(posts.id, postIds))
      : Promise.resolve([]),
    commentIds.length > 0
      ? db
          .select({
            id: comments.id,
            body: comments.body,
            deletedAt: comments.deletedAt,
          })
          .from(comments)
          .where(inArray(comments.id, commentIds))
      : Promise.resolve([]),
  ]);

  const postMap = new Map(postRows.map((p) => [p.id, p]));
  const commentMap = new Map(commentRows.map((c) => [c.id, c]));

  return rows.map((row) => {
    const target =
      row.targetType === "post"
        ? postMap.get(row.targetId)
        : commentMap.get(row.targetId);
    const exists = Boolean(target && target.deletedAt === null);
    return {
      ...row,
      targetExists: exists,
      targetPreview: exists && target ? target.body.slice(0, 200) : null,
    };
  });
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
      status: parsed.data.resolution,
      resolvedByAdminId: actor.userId,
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
  if (parsed.data.resolution === "resolved_removed") {
    try {
      if (existing.targetType === "post") {
        await deletePost(
          db,
          { userId: actor.userId, role: "admin" },
          existing.targetId,
          now
        );
      } else {
        await deleteComment(
          db,
          { userId: actor.userId, role: "admin" },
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
              eq(reports.status, parsed.data.resolution)
            )
          );
        throw error;
      }
    }
  }

  await recordAccessLog(db, {
    userId: actor.userId,
    action: "moderation.report.resolved",
    ipAddress: options.ipAddress ?? null,
    userAgent: options.userAgent ?? null,
    metadata: {
      reportId: updated.id,
      resolution: parsed.data.resolution,
      targetType: existing.targetType,
      targetId: existing.targetId,
      contentRemoved,
    },
    occurredAt: now,
  });

  return updated;
}
