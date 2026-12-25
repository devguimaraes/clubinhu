"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/app/(club)/actions";
import { getActionErrorMessage } from "@/lib/presentation";
import { checkD1RateLimit } from "@/lib/rate-limit";
import { getRuntimeContext, requireServerMember } from "@/lib/runtime";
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

/** Valida, confere a sessao e devolve o erro ja escrito para a pessoa. */
async function asMember<Schema extends z.ZodType>(
  schema: Schema,
  rawInput: unknown,
  fallback: string,
  run: (
    input: z.output<Schema>,
    context: {
      runtime: Awaited<ReturnType<typeof getRuntimeContext>>;
      user: Awaited<ReturnType<typeof requireServerMember>>["user"];
    }
  ) => Promise<ActionResult | void>
): Promise<ActionResult> {
  const parsed = schema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: fallback };
  }
  try {
    const runtime = await getRuntimeContext();
    const { user } = await requireServerMember({ runtime });
    return (await run(parsed.data, { runtime, user })) ?? { ok: true };
  } catch (error) {
    return { ok: false, error: getActionErrorMessage(error, fallback) };
  }
}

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
