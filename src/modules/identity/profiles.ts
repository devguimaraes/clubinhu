import {
  and,
  asc,
  desc,
  eq,
  inArray,
  ne,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import {
  PROFILE_NICHES,
  type ProfileNiche,
  type Segment,
  SEGMENTS,
} from "@/db/constants";
import { notSuspended } from "@/db/filters";
import { mediaAssets, profiles, suspensions, users } from "@/db/schema";
import { type ProfileNetwork, toProfileUrl } from "@/lib/profile-links";
import { IdentityError } from "./errors";

export const handleSchema = z
  .string()
  .trim()
  .transform((value) => (value.startsWith("@") ? value.slice(1) : value))
  .transform((value) => value.toLowerCase())
  .pipe(
    z
      .string()
      .min(3, "O @ precisa ter pelo menos 3 caracteres.")
      .max(30, "O @ pode ter no máximo 30 caracteres.")
      .regex(
        /^[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?$/,
        "Use apenas letras minúsculas, números, hífen ou underline."
      )
  );

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    if (parsed.username !== "" || parsed.password !== "") {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function profileLinkSchema(network: ProfileNetwork, message: string) {
  return z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) => toProfileUrl(network, value ?? "") || null)
    .refine((value) => value === null || isSafeHttpUrl(value), { message })
    .refine((value) => value === null || value.length <= 500, {
      message: "O endereço pode ter no máximo 500 caracteres.",
    });
}

export const profileInputSchema = z.object({
  handle: handleSchema,
  displayName: z
    .string()
    .trim()
    .min(2, "O nome precisa ter pelo menos 2 caracteres.")
    .max(60, "O nome pode ter no máximo 60 caracteres."),
  bio: z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) => {
      if (typeof value !== "string") {
        return null;
      }
      const trimmed = value.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine((value) => value === null || value.length <= 500, {
      message: "A bio pode ter no máximo 500 caracteres.",
    }),
  niche: z.enum(PROFILE_NICHES),
  segments: z
    .array(z.enum(SEGMENTS))
    .default([])
    // Na ordem da lista e sem repetir, qualquer que seja a ordem dos toques.
    .transform((picked) => SEGMENTS.filter((item) => picked.includes(item))),
  avatarMediaId: z
    .union([z.string().uuid(), z.null()])
    .optional()
    .transform((value) => value ?? null),
  instagramUrl: profileLinkSchema(
    "instagram",
    "Confira o Instagram: use o arroba ou o endereço do perfil."
  ),
  tiktokUrl: profileLinkSchema(
    "tiktok",
    "Confira o TikTok: use o arroba ou o endereço do perfil."
  ),
  youtubeUrl: profileLinkSchema(
    "youtube",
    "Confira o YouTube: use o arroba ou o endereço do canal."
  ),
  linkedinUrl: profileLinkSchema(
    "linkedin",
    "Confira o LinkedIn: use o endereço do perfil."
  ),
  websiteUrl: profileLinkSchema(
    "website",
    "Confira o site: use um endereço como seusite.com.br."
  ),
});

export type ProfileInput = z.input<typeof profileInputSchema>;

export const directorySearchSchema = z.object({
  query: z.string().trim().max(100).optional(),
  niche: z.enum(PROFILE_NICHES).optional(),
  segment: z.enum(SEGMENTS).optional(),
  sort: z.enum(["name", "newest"]).default("name"),
  limit: z.number().int().min(1).max(50).default(20),
  offset: z.number().int().min(0).default(0),
  /** Quem esta olhando nao precisa se achar na lista. */
  excludeUserId: z.string().optional(),
});

export type DirectorySearchParams = z.input<typeof directorySearchSchema>;

export interface PublicProfile {
  userId: string;
  handle: string;
  displayName: string;
  bio: string | null;
  niche: ProfileNiche;
  /** Mercados que o Member atende. */
  segments: Segment[];
  avatarMediaId: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  youtubeUrl: string | null;
  linkedinUrl: string | null;
  websiteUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function escapeLikePattern(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

function isUniqueHandleError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const msg = error.message.toLowerCase();
  return msg.includes("unique") && msg.includes("handle");
}

export async function upsertProfile(
  db: Database,
  userId: string,
  rawInput: ProfileInput,
  now: Date = new Date()
): Promise<PublicProfile> {
  const parsed = profileInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new IdentityError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Dados de perfil inválidos."
    );
  }

  const data = parsed.data;

  // Garante posse do avatar (prevencao de IDOR).
  if (data.avatarMediaId !== null) {
    const [asset] = await db
      .select({
        id: mediaAssets.id,
        ownerUserId: mediaAssets.ownerUserId,
        purpose: mediaAssets.purpose,
        status: mediaAssets.status,
      })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, data.avatarMediaId))
      .limit(1);

    if (
      !asset ||
      asset.ownerUserId !== userId ||
      asset.purpose !== "avatar" ||
      asset.status === "pending_delete"
    ) {
      throw new IdentityError(
        "INVALID_MEDIA",
        400,
        "Avatar inválido ou não pertence à sua conta."
      );
    }
  }

  const [conflict] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(and(eq(profiles.handle, data.handle), ne(profiles.userId, userId)))
    .limit(1);

  if (conflict) {
    throw new IdentityError(
      "HANDLE_TAKEN",
      409,
      "Esse @handle já está sendo usado por outro membro."
    );
  }

  const [existing] = await db
    .select({
      userId: profiles.userId,
      createdAt: profiles.createdAt,
      avatarMediaId: profiles.avatarMediaId,
    })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  try {
    if (existing) {
      await db
        .update(profiles)
        .set({
          handle: data.handle,
          displayName: data.displayName,
          bio: data.bio,
          niche: data.niche,
          segments: data.segments,
          avatarMediaId: data.avatarMediaId,
          instagramUrl: data.instagramUrl,
          tiktokUrl: data.tiktokUrl,
          youtubeUrl: data.youtubeUrl,
          linkedinUrl: data.linkedinUrl,
          websiteUrl: data.websiteUrl,
          updatedAt: now,
        })
        .where(eq(profiles.userId, userId));
    } else {
      await db.insert(profiles).values({
        userId,
        handle: data.handle,
        displayName: data.displayName,
        bio: data.bio,
        niche: data.niche,
        segments: data.segments,
        avatarMediaId: data.avatarMediaId,
        instagramUrl: data.instagramUrl,
        tiktokUrl: data.tiktokUrl,
        youtubeUrl: data.youtubeUrl,
        linkedinUrl: data.linkedinUrl,
        websiteUrl: data.websiteUrl,
        createdAt: now,
        updatedAt: now,
      });
      // Quem se cadastra por e-mail so diz o nome aqui.
      await db
        .update(users)
        .set({ name: data.displayName, updatedAt: now })
        .where(eq(users.id, userId));
    }

    if (
      existing?.avatarMediaId &&
      existing.avatarMediaId !== data.avatarMediaId
    ) {
      await db
        .update(mediaAssets)
        .set({ status: "pending_delete", ownerUserId: null })
        .where(
          and(
            eq(mediaAssets.id, existing.avatarMediaId),
            eq(mediaAssets.ownerUserId, userId),
            eq(mediaAssets.purpose, "avatar")
          )
        );
    }

    if (data.avatarMediaId !== null) {
      await db
        .update(mediaAssets)
        .set({ status: "attached" })
        .where(
          and(
            eq(mediaAssets.id, data.avatarMediaId),
            eq(mediaAssets.ownerUserId, userId),
            eq(mediaAssets.purpose, "avatar"),
            ne(mediaAssets.status, "pending_delete")
          )
        );
    }
  } catch (error) {
    if (isUniqueHandleError(error)) {
      throw new IdentityError(
        "HANDLE_TAKEN",
        409,
        "Esse @handle já está sendo usado por outro membro."
      );
    }
    throw error;
  }

  const saved = await getProfileByUserId(db, userId);
  if (!saved) {
    throw new Error("Failed to load saved profile");
  }
  return saved;
}

export async function isHandleAvailable(
  db: Database,
  userId: string,
  rawHandle: string
): Promise<boolean> {
  const parsed = handleSchema.safeParse(rawHandle);
  if (!parsed.success) {
    return false;
  }
  const rows = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(and(eq(profiles.handle, parsed.data), ne(profiles.userId, userId)))
    .limit(1);
  return rows.length === 0;
}

export async function getProfileByUserId(
  db: Database,
  userId: string
): Promise<PublicProfile | null> {
  const [row] = await db
    .select({
      userId: profiles.userId,
      handle: profiles.handle,
      displayName: profiles.displayName,
      bio: profiles.bio,
      niche: profiles.niche,
      segments: profiles.segments,
      avatarMediaId: profiles.avatarMediaId,
      instagramUrl: profiles.instagramUrl,
      tiktokUrl: profiles.tiktokUrl,
      youtubeUrl: profiles.youtubeUrl,
      linkedinUrl: profiles.linkedinUrl,
      websiteUrl: profiles.websiteUrl,
      createdAt: profiles.createdAt,
      updatedAt: profiles.updatedAt,
    })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  return row ?? null;
}

export async function getProfileByHandle(
  db: Database,
  rawHandle: string
): Promise<PublicProfile | null> {
  const parsed = handleSchema.safeParse(rawHandle);
  if (!parsed.success) {
    return null;
  }

  const [row] = await db
    .select({
      userId: profiles.userId,
      handle: profiles.handle,
      displayName: profiles.displayName,
      bio: profiles.bio,
      niche: profiles.niche,
      segments: profiles.segments,
      avatarMediaId: profiles.avatarMediaId,
      instagramUrl: profiles.instagramUrl,
      tiktokUrl: profiles.tiktokUrl,
      youtubeUrl: profiles.youtubeUrl,
      linkedinUrl: profiles.linkedinUrl,
      websiteUrl: profiles.websiteUrl,
      createdAt: profiles.createdAt,
      updatedAt: profiles.updatedAt,
    })
    .from(profiles)
    .where(
      and(
        eq(profiles.handle, parsed.data),
        notExists(
          db
            .select({ id: suspensions.id })
            .from(suspensions)
            .where(
              and(
                eq(suspensions.userId, profiles.userId),
                eq(suspensions.active, true)
              )
            )
        )
      )
    )
    .limit(1);

  return row ?? null;
}

const MAX_SUGGESTIONS = 5;

export interface MemberSuggestion {
  userId: string;
  handle: string;
  displayName: string;
  avatarMediaId: string | null;
}

/** Quem combina com o que ja foi digitado depois do @. */
export async function suggestMembers(
  db: Database,
  viewerUserId: string,
  query: string
): Promise<MemberSuggestion[]> {
  const prefix = `${escapeLikePattern(query.toLowerCase())}%`;
  const handleMatches = sql`${profiles.handle} LIKE ${prefix} ESCAPE '\\'`;
  return db
    .select({
      userId: profiles.userId,
      handle: profiles.handle,
      displayName: profiles.displayName,
      avatarMediaId: profiles.avatarMediaId,
    })
    .from(profiles)
    .where(
      and(
        ne(profiles.userId, viewerUserId),
        or(
          handleMatches,
          sql`lower(${profiles.displayName}) LIKE ${prefix} ESCAPE '\\'`,
          sql`lower(${profiles.displayName}) LIKE ${`% ${prefix}`} ESCAPE '\\'`
        ),
        notExists(
          db
            .select({ id: suspensions.id })
            .from(suspensions)
            .where(
              and(
                eq(suspensions.userId, profiles.userId),
                eq(suspensions.active, true)
              )
            )
        )
      )
    )
    .orderBy(desc(handleMatches), asc(profiles.displayName), asc(profiles.handle))
    .limit(MAX_SUGGESTIONS);
}

export async function searchDirectory(
  db: Database,
  rawParams: DirectorySearchParams = {}
): Promise<PublicProfile[]> {
  const parsed = directorySearchSchema.safeParse(rawParams);
  if (!parsed.success) {
    throw new IdentityError(
      "VALIDATION_ERROR",
      400,
      "Parâmetros de busca inválidos."
    );
  }

  const { query, niche, segment, sort, limit, offset, excludeUserId } =
    parsed.data;

  const conditions = [
    notExists(
      db
        .select({ id: suspensions.id })
        .from(suspensions)
        .where(
          and(
            eq(suspensions.userId, profiles.userId),
            eq(suspensions.active, true)
          )
        )
    ),
  ];

  if (excludeUserId) {
    conditions.push(ne(profiles.userId, excludeUserId));
  }

  if (niche) {
    conditions.push(eq(profiles.niche, niche));
  }

  if (segment) {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM json_each(${profiles.segments}) WHERE value = ${segment})`
    );
  }

  if (query && query.length > 0) {
    const cleaned = query.startsWith("@") ? query.slice(1) : query;
    if (cleaned.length > 0) {
      const pattern = `%${escapeLikePattern(cleaned.toLowerCase())}%`;
      const searchCond = or(
        sql`lower(${profiles.displayName}) LIKE ${pattern} ESCAPE '\\'`,
        sql`lower(${profiles.handle}) LIKE ${pattern} ESCAPE '\\'`
      );
      if (searchCond) {
        conditions.push(searchCond);
      }
    }
  }

  return db
    .select({
      userId: profiles.userId,
      handle: profiles.handle,
      displayName: profiles.displayName,
      bio: profiles.bio,
      niche: profiles.niche,
      segments: profiles.segments,
      avatarMediaId: profiles.avatarMediaId,
      instagramUrl: profiles.instagramUrl,
      tiktokUrl: profiles.tiktokUrl,
      youtubeUrl: profiles.youtubeUrl,
      linkedinUrl: profiles.linkedinUrl,
      websiteUrl: profiles.websiteUrl,
      createdAt: profiles.createdAt,
      updatedAt: profiles.updatedAt,
    })
    .from(profiles)
    .where(and(...conditions))
    .orderBy(
      ...(sort === "newest" ? [desc(profiles.createdAt)] : []),
      asc(profiles.displayName),
      asc(profiles.handle)
    )
    .limit(limit)
    .offset(offset);
}

/** Quais destas pessoas estao no clube agora: com carteirinha e sem suspensao. */
export async function findActiveMembers(
  db: Database,
  userIds: readonly string[]
): Promise<Set<string>> {
  const rows = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(
      and(
        inArray(profiles.userId, [...userIds]),
        notSuspended("profiles.user_id")
      )
    );
  return new Set(rows.map((row) => row.userId));
}
