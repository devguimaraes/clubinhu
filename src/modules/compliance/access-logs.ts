import { lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import { accessLogs } from "@/db/schema";
import { sha256Hex } from "@/lib/crypto";

// Marco Civil da Internet: pelo menos 6 meses. O semestre mais longo tem 184 dias.
export const ACCESS_LOG_RETENTION_DAYS = 184;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const SENSITIVE_KEY_PATTERN =
  /password|passwd|secret|token|cookie|authorization|signed|presign|api[-_]?key|credential/i;

const recordAccessLogInputSchema = z.object({
  userId: z.string().trim().min(1).nullable().optional(),
  actorKey: z.string().trim().min(1).optional(),
  action: z.string().trim().min(1).max(100),
  ipAddress: z.string().trim().max(100).nullable().optional(),
  userAgent: z.string().trim().max(500).nullable().optional(),
  metadata: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))
    .optional(),
  occurredAt: z.date().optional(),
});

export type RecordAccessLogInput = z.input<typeof recordAccessLogInputSchema>;

function sanitizeMetadata(
  raw: Record<string, string | number | boolean | null> | undefined
): string | null {
  if (!raw) {
    return null;
  }
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      continue;
    }
    if (
      typeof value === "string" &&
      (/https?:\/\/[^\s]*X-Amz-Signature=/i.test(value) ||
        /[?&](?:access_token|refresh_token|code)=/i.test(value))
    ) {
      continue;
    }
    clean[key] = value;
  }
  return Object.keys(clean).length > 0 ? JSON.stringify(clean) : null;
}

// Append-only: sem rotas ou metodos de edicao ou exclusao manual.
export async function recordAccessLog(
  db: Database,
  rawInput: RecordAccessLogInput
): Promise<{ id: string }> {
  const input = recordAccessLogInputSchema.parse(rawInput);
  const occurredAt = input.occurredAt ?? new Date();
  const actorSource =
    input.actorKey ?? input.userId ?? input.ipAddress ?? "anonymous";
  const actorHash = await sha256Hex(actorSource);
  const id = crypto.randomUUID();

  await db.insert(accessLogs).values({
    id,
    userId: input.userId ?? null,
    actorHash,
    action: input.action,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
    metadata: sanitizeMetadata(input.metadata),
    occurredAt,
  });

  return { id };
}

export async function purgeExpiredAccessLogs(
  db: Database,
  now: Date = new Date()
): Promise<{ deletedCount: number; cutoff: Date }> {
  const cutoff = new Date(now.getTime() - ACCESS_LOG_RETENTION_DAYS * MS_PER_DAY);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(accessLogs)
    .where(lt(accessLogs.occurredAt, cutoff));

  const deletedCount = Number(countRow?.count ?? 0);

  if (deletedCount > 0) {
    await db.delete(accessLogs).where(lt(accessLogs.occurredAt, cutoff));
  }

  return { deletedCount, cutoff };
}
