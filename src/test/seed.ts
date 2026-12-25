import type { Database } from "@/db";
import type { ProfileNiche, UserRole } from "@/db/constants";
import { profiles, topics, users } from "@/db/schema";

export const T0 = new Date("2026-12-01T12:00:00Z");
export const minutes = (amount: number) =>
  new Date(T0.getTime() + amount * 60_000);

export async function seedMember(
  db: Database,
  id: string,
  {
    role = "member",
    niche = "creator",
  }: { role?: UserRole; niche?: ProfileNiche } = {}
): Promise<string> {
  await db.insert(users).values({
    id,
    name: id,
    email: `${id}@clubinhu.test`,
    emailVerified: true,
    role,
    createdAt: T0,
    updatedAt: T0,
  });
  await db.insert(profiles).values({
    userId: id,
    handle: id,
    displayName: id,
    niche,
    noticesSeenAt: T0,
    createdAt: T0,
    updatedAt: T0,
  });
  return id;
}

export async function seedTopic(db: Database, id = "geral"): Promise<string> {
  await db.insert(topics).values({
    id,
    slug: id,
    name: id,
    createdAt: T0,
    updatedAt: T0,
  });
  return id;
}
