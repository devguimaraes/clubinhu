import { and, desc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import { invitations } from "@/db/schema";
import { generateInvitationCode } from "@/lib/crypto";
import { IdentityError } from "./errors";
import type { AuthenticatedUser } from "./guards";

export const invitationCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{6,32}$/, "Código de convite inválido.");

export const createInvitationInputSchema = z.object({
  maxUses: z.number().int().min(1).max(1000).default(1),
  expiresInDays: z.number().int().min(1).max(365).optional(),
  expiresAt: z.date().optional(),
  note: z.string().trim().max(500).optional(),
});

export type CreateInvitationInput = z.input<typeof createInvitationInputSchema>;

export type InvitationComputedStatus =
  | "active"
  | "revoked"
  | "expired"
  | "exhausted";

export interface AdminInvitationView {
  id: string;
  code: string;
  note: string | null;
  maxUses: number;
  usesCount: number;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
  status: InvitationComputedStatus;
}

export interface PublicInvitationValidation {
  valid: boolean;
  status: "valid" | "not_found" | "revoked" | "expired" | "exhausted";
  expiresAt?: Date;
}

export interface ConsumedInvitation {
  id: string;
  code: string;
}

const DEFAULT_EXPIRES_IN_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function assertAdminActor(actor: AuthenticatedUser): void {
  if (actor.role !== "admin") {
    throw new IdentityError(
      "FORBIDDEN",
      403,
      "Apenas administradores podem gerenciar convites."
    );
  }
}

function computeStatus(
  row: {
    revokedAt: Date | null;
    expiresAt: Date;
    usesCount: number;
    maxUses: number;
  },
  now: Date
): InvitationComputedStatus {
  if (row.revokedAt !== null) {
    return "revoked";
  }
  if (row.expiresAt.getTime() <= now.getTime()) {
    return "expired";
  }
  if (row.usesCount >= row.maxUses) {
    return "exhausted";
  }
  return "active";
}

export async function createInvitation(
  db: Database,
  actorAdmin: AuthenticatedUser,
  rawInput: CreateInvitationInput = {},
  now: Date = new Date()
): Promise<AdminInvitationView> {
  assertAdminActor(actorAdmin);

  const parsed = createInvitationInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new IdentityError(
      "VALIDATION_ERROR",
      400,
      "Dados inválidos para criação do convite."
    );
  }

  const { maxUses, expiresInDays, expiresAt: explicitExpiry, note } = parsed.data;
  const expiresAt =
    explicitExpiry ??
    new Date(now.getTime() + (expiresInDays ?? DEFAULT_EXPIRES_IN_DAYS) * MS_PER_DAY);

  if (expiresAt.getTime() <= now.getTime()) {
    throw new IdentityError(
      "VALIDATION_ERROR",
      400,
      "A data de expiração do convite deve estar no futuro."
    );
  }

  const id = crypto.randomUUID();
  const code = generateInvitationCode(12);

  const [created] = await db
    .insert(invitations)
    .values({
      id,
      code,
      createdByAdminId: actorAdmin.id,
      note: note && note.length > 0 ? note : null,
      maxUses,
      usesCount: 0,
      expiresAt,
      revokedAt: null,
      createdAt: now,
    })
    .returning({
      id: invitations.id,
      code: invitations.code,
      note: invitations.note,
      maxUses: invitations.maxUses,
      usesCount: invitations.usesCount,
      expiresAt: invitations.expiresAt,
      revokedAt: invitations.revokedAt,
      createdAt: invitations.createdAt,
    });

  if (!created) {
    throw new Error("Failed to create invitation");
  }

  return {
    ...created,
    status: computeStatus(created, now),
  };
}

export async function listInvitations(
  db: Database,
  actorAdmin: AuthenticatedUser,
  now: Date = new Date()
): Promise<AdminInvitationView[]> {
  assertAdminActor(actorAdmin);

  const rows = await db
    .select({
      id: invitations.id,
      code: invitations.code,
      note: invitations.note,
      maxUses: invitations.maxUses,
      usesCount: invitations.usesCount,
      expiresAt: invitations.expiresAt,
      revokedAt: invitations.revokedAt,
      createdAt: invitations.createdAt,
    })
    .from(invitations)
    .orderBy(desc(invitations.createdAt));

  return rows.map((row) => ({
    ...row,
    status: computeStatus(row, now),
  }));
}

export async function revokeInvitation(
  db: Database,
  actorAdmin: AuthenticatedUser,
  invitationId: string,
  now: Date = new Date()
): Promise<AdminInvitationView> {
  assertAdminActor(actorAdmin);

  const [existing] = await db
    .select({
      id: invitations.id,
      code: invitations.code,
      note: invitations.note,
      maxUses: invitations.maxUses,
      usesCount: invitations.usesCount,
      expiresAt: invitations.expiresAt,
      revokedAt: invitations.revokedAt,
      createdAt: invitations.createdAt,
    })
    .from(invitations)
    .where(eq(invitations.id, invitationId))
    .limit(1);

  if (!existing) {
    throw new IdentityError("NOT_FOUND", 404, "Convite não encontrado.");
  }

  if (existing.revokedAt !== null) {
    return {
      ...existing,
      status: "revoked",
    };
  }

  const [updated] = await db
    .update(invitations)
    .set({ revokedAt: now })
    .where(and(eq(invitations.id, invitationId), isNull(invitations.revokedAt)))
    .returning({
      id: invitations.id,
      code: invitations.code,
      note: invitations.note,
      maxUses: invitations.maxUses,
      usesCount: invitations.usesCount,
      expiresAt: invitations.expiresAt,
      revokedAt: invitations.revokedAt,
      createdAt: invitations.createdAt,
    });

  const finalRow = updated ?? { ...existing, revokedAt: now };
  return {
    ...finalRow,
    status: computeStatus(finalRow, now),
  };
}

// Projecao publica estrita: nunca expoe note interna, criador, contadores ou dados de usuarios.
export async function validatePublicInvitation(
  db: Database,
  rawCode: string,
  now: Date = new Date()
): Promise<PublicInvitationValidation> {
  const parsed = invitationCodeSchema.safeParse(rawCode);
  if (!parsed.success) {
    return { valid: false, status: "not_found" };
  }

  const [row] = await db
    .select({
      expiresAt: invitations.expiresAt,
      revokedAt: invitations.revokedAt,
      usesCount: invitations.usesCount,
      maxUses: invitations.maxUses,
    })
    .from(invitations)
    .where(eq(invitations.code, parsed.data))
    .limit(1);

  if (!row) {
    return { valid: false, status: "not_found" };
  }

  if (row.revokedAt !== null) {
    return { valid: false, status: "revoked" };
  }

  if (row.expiresAt.getTime() <= now.getTime()) {
    return { valid: false, status: "expired" };
  }

  if (row.usesCount >= row.maxUses) {
    return { valid: false, status: "exhausted" };
  }

  return {
    valid: true,
    status: "valid",
    expiresAt: row.expiresAt,
  };
}

// Consumo atomico no D1: apenas 1 requisicao concorrente vence quando maxUses = 1.
export async function consumeInvitationAtomic(
  db: Database,
  rawCode: string,
  now: Date = new Date()
): Promise<ConsumedInvitation | null> {
  const parsed = invitationCodeSchema.safeParse(rawCode);
  if (!parsed.success) {
    return null;
  }

  const [consumed] = await db
    .update(invitations)
    .set({
      usesCount: sql`${invitations.usesCount} + 1`,
    })
    .where(
      and(
        eq(invitations.code, parsed.data),
        isNull(invitations.revokedAt),
        gt(invitations.expiresAt, now),
        lt(invitations.usesCount, invitations.maxUses)
      )
    )
    .returning({
      id: invitations.id,
      code: invitations.code,
    });

  return consumed ?? null;
}

// Compensacao segura caso a criacao do User falhe apos o incremento atomico.
export async function releaseInvitationUse(
  db: Database,
  invitationId: string
): Promise<void> {
  await db
    .update(invitations)
    .set({
      usesCount: sql`CASE WHEN ${invitations.usesCount} > 0 THEN ${invitations.usesCount} - 1 ELSE 0 END`,
    })
    .where(eq(invitations.id, invitationId));
}
