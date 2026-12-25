import { asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import { invitations, waitlistEntries } from "@/db/schema";
import { IdentityError } from "./errors";
import type { AuthenticatedUser } from "./guards";
import { createInvitation } from "./invitations";

/** Prazo do convite que sai da lista: maior que o padrao, pois a pessoa nao espera por ele. */
export const WAITLIST_INVITE_DAYS = 14;

export const joinWaitlistInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Escreva o seu nome.")
    .max(80, "O nome pode ter no máximo 80 caracteres."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Confira o e-mail.")
    .pipe(z.email("Confira o e-mail.")),
  consent: z.literal(true, {
    error: "Precisamos do seu ok para guardar o e-mail.",
  }),
});

export type JoinWaitlistInput = z.input<typeof joinWaitlistInputSchema>;

export interface WaitlistEntryView {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  invitedAt: Date | null;
  /** Codigo do convite ja gerado; nulo se ainda nao foi chamado. */
  invitationCode: string | null;
}

function assertAdmin(actor: AuthenticatedUser): void {
  if (actor.role !== "admin") {
    throw new IdentityError(
      "FORBIDDEN",
      403,
      "Apenas administradores podem ver a lista de espera."
    );
  }
}

/**
 * Coloca um Visitor na lista. Quem ja esta nela nao muda de lugar, e quem
 * chama nao deve contar ao Visitor que o e-mail ja existia.
 */
export async function joinWaitlist(
  db: Database,
  rawInput: unknown,
  now: Date = new Date()
): Promise<{ created: { id: string; name: string; email: string } | null }> {
  const parsed = joinWaitlistInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new IdentityError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Confira os dados."
    );
  }

  const [created] = await db
    .insert(waitlistEntries)
    .values({
      id: crypto.randomUUID(),
      name: parsed.data.name,
      email: parsed.data.email,
      consentedAt: now,
      createdAt: now,
    })
    .onConflictDoNothing({ target: waitlistEntries.email })
    .returning({
      id: waitlistEntries.id,
      name: waitlistEntries.name,
      email: waitlistEntries.email,
    });

  return { created: created ?? null };
}

/** Apaga os dados da pessoa. O `id` veio no e-mail que so ela recebeu. */
export async function leaveWaitlist(db: Database, id: string): Promise<void> {
  await db.delete(waitlistEntries).where(eq(waitlistEntries.id, id));
}

/** Quem espera vem primeiro, por ordem de chegada; quem ja foi chamado, depois. */
export async function listWaitlist(
  db: Database,
  actor: AuthenticatedUser
): Promise<WaitlistEntryView[]> {
  assertAdmin(actor);
  return db
    .select({
      id: waitlistEntries.id,
      name: waitlistEntries.name,
      email: waitlistEntries.email,
      createdAt: waitlistEntries.createdAt,
      invitedAt: waitlistEntries.invitedAt,
      invitationCode: invitations.code,
    })
    .from(waitlistEntries)
    .leftJoin(invitations, eq(invitations.id, waitlistEntries.invitationId))
    .orderBy(
      sql`${waitlistEntries.invitedAt} IS NOT NULL`,
      asc(waitlistEntries.createdAt)
    );
}

/** Gera um Invitation de um uso para a pessoa e marca a vez dela. */
export async function inviteFromWaitlist(
  db: Database,
  actor: AuthenticatedUser,
  entryId: string,
  now: Date = new Date()
): Promise<{ name: string; email: string; code: string; expiresAt: Date }> {
  assertAdmin(actor);
  const [entry] = await db
    .select()
    .from(waitlistEntries)
    .where(eq(waitlistEntries.id, entryId))
    .limit(1);
  if (!entry) {
    throw new IdentityError("NOT_FOUND", 404, "Essa pessoa saiu da lista.");
  }

  const invitation = await createInvitation(
    db,
    actor,
    { maxUses: 1, expiresInDays: WAITLIST_INVITE_DAYS, note: "Lista de espera" },
    now
  );
  await db
    .update(waitlistEntries)
    .set({ invitationId: invitation.id, invitedAt: now })
    .where(eq(waitlistEntries.id, entry.id));

  return {
    name: entry.name,
    email: entry.email,
    code: invitation.code,
    expiresAt: invitation.expiresAt,
  };
}

export async function removeFromWaitlist(
  db: Database,
  actor: AuthenticatedUser,
  entryId: string
): Promise<void> {
  assertAdmin(actor);
  await leaveWaitlist(db, entryId);
}
