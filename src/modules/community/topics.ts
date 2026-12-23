import { and, asc, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import type { UserRole } from "@/db/constants";
import { topics } from "@/db/schema";
import { CommunityError } from "./errors";

export interface CommunityActor {
  userId: string;
  role: UserRole;
}

export const topicSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "O slug precisa ter pelo menos 2 caracteres.")
  .max(40, "O slug pode ter no máximo 40 caracteres.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Use apenas letras minúsculas, números e hífen."
  );

export const createTopicInputSchema = z.object({
  slug: topicSlugSchema,
  name: z
    .string()
    .trim()
    .min(2, "O nome do tópico precisa ter pelo menos 2 caracteres.")
    .max(60, "O nome do tópico pode ter no máximo 60 caracteres."),
  description: z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) => {
      if (typeof value !== "string") {
        return null;
      }
      const trimmed = value.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine((value) => value === null || value.length <= 240, {
      message: "A descrição pode ter no máximo 240 caracteres.",
    }),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
});

export type CreateTopicInput = z.input<typeof createTopicInputSchema>;

export const updateTopicInputSchema = z
  .object({
    slug: topicSlugSchema.optional(),
    name: z
      .string()
      .trim()
      .min(2, "O nome do tópico precisa ter pelo menos 2 caracteres.")
      .max(60, "O nome do tópico pode ter no máximo 60 caracteres.")
      .optional(),
    description: z
      .union([z.string(), z.null()])
      .optional()
      .transform((value) => {
        if (value === undefined) {
          return undefined;
        }
        if (value === null) {
          return null;
        }
        const trimmed = value.trim();
        return trimmed.length === 0 ? null : trimmed;
      })
      .refine((value) => value === undefined || value === null || value.length <= 240, {
        message: "A descrição pode ter no máximo 240 caracteres.",
      }),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
  })
  .refine(
    (data) =>
      data.slug !== undefined ||
      data.name !== undefined ||
      data.description !== undefined ||
      data.sortOrder !== undefined,
    { message: "Informe ao menos um campo para atualizar o tópico." }
  );

export type UpdateTopicInput = z.input<typeof updateTopicInputSchema>;

export type TopicRecord = typeof topics.$inferSelect;

function assertAdmin(actor: CommunityActor): void {
  if (actor.role !== "admin") {
    throw new CommunityError(
      "FORBIDDEN",
      403,
      "Apenas administradores podem gerenciar tópicos."
    );
  }
}

function isUniqueSlugError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const msg = error.message.toLowerCase();
  return msg.includes("unique") && msg.includes("slug");
}

export async function listActiveTopics(db: Database): Promise<TopicRecord[]> {
  return db
    .select()
    .from(topics)
    .where(isNull(topics.archivedAt))
    .orderBy(asc(topics.sortOrder), asc(topics.name));
}

export async function listAllTopics(
  db: Database,
  actor: CommunityActor
): Promise<TopicRecord[]> {
  assertAdmin(actor);
  return db
    .select()
    .from(topics)
    .orderBy(asc(topics.sortOrder), asc(topics.name));
}

export async function createTopic(
  db: Database,
  actor: CommunityActor,
  rawInput: CreateTopicInput,
  now: Date = new Date()
): Promise<TopicRecord> {
  assertAdmin(actor);

  const parsed = createTopicInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new CommunityError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Dados do tópico inválidos."
    );
  }

  const [conflict] = await db
    .select({ id: topics.id })
    .from(topics)
    .where(eq(topics.slug, parsed.data.slug))
    .limit(1);

  if (conflict) {
    throw new CommunityError(
      "CONFLICT",
      409,
      "Já existe um tópico com esse slug."
    );
  }

  const id = crypto.randomUUID();
  try {
    const [created] = await db
      .insert(topics)
      .values({
        id,
        slug: parsed.data.slug,
        name: parsed.data.name,
        description: parsed.data.description,
        sortOrder: parsed.data.sortOrder,
        archivedAt: null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (!created) {
      throw new Error("Failed to insert topic");
    }
    return created;
  } catch (error) {
    if (isUniqueSlugError(error)) {
      throw new CommunityError(
        "CONFLICT",
        409,
        "Já existe um tópico com esse slug."
      );
    }
    throw error;
  }
}

export async function updateTopic(
  db: Database,
  actor: CommunityActor,
  topicId: string,
  rawInput: UpdateTopicInput,
  now: Date = new Date()
): Promise<TopicRecord> {
  assertAdmin(actor);

  const parsed = updateTopicInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new CommunityError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Dados de atualização inválidos."
    );
  }

  const [existing] = await db
    .select({ id: topics.id })
    .from(topics)
    .where(eq(topics.id, topicId))
    .limit(1);

  if (!existing) {
    throw new CommunityError("NOT_FOUND", 404, "Tópico não encontrado.");
  }

  if (parsed.data.slug !== undefined) {
    const [conflict] = await db
      .select({ id: topics.id })
      .from(topics)
      .where(and(eq(topics.slug, parsed.data.slug), ne(topics.id, topicId)))
      .limit(1);
    if (conflict) {
      throw new CommunityError(
        "CONFLICT",
        409,
        "Já existe outro tópico com esse slug."
      );
    }
  }

  try {
    const [updated] = await db
      .update(topics)
      .set({
        ...(parsed.data.slug !== undefined ? { slug: parsed.data.slug } : {}),
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description }
          : {}),
        ...(parsed.data.sortOrder !== undefined
          ? { sortOrder: parsed.data.sortOrder }
          : {}),
        updatedAt: now,
      })
      .where(eq(topics.id, topicId))
      .returning();

    if (!updated) {
      throw new CommunityError("NOT_FOUND", 404, "Tópico não encontrado.");
    }
    return updated;
  } catch (error) {
    if (isUniqueSlugError(error)) {
      throw new CommunityError(
        "CONFLICT",
        409,
        "Já existe outro tópico com esse slug."
      );
    }
    throw error;
  }
}

export async function archiveTopic(
  db: Database,
  actor: CommunityActor,
  topicId: string,
  archived = true,
  now: Date = new Date()
): Promise<TopicRecord> {
  assertAdmin(actor);

  const [updated] = await db
    .update(topics)
    .set({
      archivedAt: archived ? now : null,
      updatedAt: now,
    })
    .where(eq(topics.id, topicId))
    .returning();

  if (!updated) {
    throw new CommunityError("NOT_FOUND", 404, "Tópico não encontrado.");
  }
  return updated;
}
