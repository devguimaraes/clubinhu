"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/app/(club)/actions";
import { asMember } from "@/lib/member-action";
import { checkD1RateLimit } from "@/lib/rate-limit";
import {
  deleteLiveMessage,
  LIVE_REACTIONS,
  postLiveMessage,
  reactToLive,
  setLiveReminder,
} from "@/modules/lives";

const MINUTE_MS = 60_000;

const reminderSchema = z.object({
  liveId: z.string().trim().min(1),
  remind: z.boolean(),
});
const messageSchema = z.object({
  liveId: z.string().trim().min(1),
  body: z.string(),
});
const messageIdSchema = z.object({ messageId: z.string().trim().min(1) });
const reactionSchema = z.object({
  liveId: z.string().trim().min(1),
  reaction: z.enum(LIVE_REACTIONS),
  amount: z.number().int().min(1).max(10),
});

export async function setLiveReminderAction(
  rawInput: unknown
): Promise<ActionResult> {
  return asMember(
    reminderSchema,
    rawInput,
    "Não foi possível guardar o lembrete.",
    async ({ liveId, remind }, { runtime, user }) => {
      await setLiveReminder(runtime.db, user.id, liveId, remind);
      revalidatePath("/lives");
    }
  );
}

export async function postLiveMessageAction(
  rawInput: unknown
): Promise<ActionResult> {
  return asMember(
    messageSchema,
    rawInput,
    "A mensagem não saiu.",
    async ({ liveId, body }, { runtime, user }) => {
      const limit = await checkD1RateLimit(runtime.db, {
        key: `live-chat:${user.id}`,
        maxRequests: 20,
        windowMs: MINUTE_MS,
      });
      if (!limit.allowed) {
        return { ok: false, error: "Calma. Espere um pouco e mande de novo." };
      }
      await postLiveMessage(runtime.db, user.id, liveId, body);
    }
  );
}

export async function deleteLiveMessageAction(
  rawInput: unknown
): Promise<ActionResult> {
  return asMember(
    messageIdSchema,
    rawInput,
    "Não foi possível apagar a mensagem.",
    ({ messageId }, { runtime, user }) =>
      deleteLiveMessage(
        runtime.db,
        { userId: user.id, role: user.role },
        messageId
      )
  );
}

export async function reactToLiveAction(
  rawInput: unknown
): Promise<ActionResult> {
  return asMember(
    reactionSchema,
    rawInput,
    "A reação não saiu.",
    async ({ liveId, reaction, amount }, { runtime, user }) => {
      const limit = await checkD1RateLimit(runtime.db, {
        key: `live-react:${user.id}`,
        maxRequests: 40,
        windowMs: MINUTE_MS,
      });
      if (limit.allowed) {
        await reactToLive(runtime.db, liveId, reaction, amount);
      }
    }
  );
}
