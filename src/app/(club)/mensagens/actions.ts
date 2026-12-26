"use server";

import { z } from "zod";
import type { ActionResult } from "@/app/(club)/actions";
import { asMember } from "@/lib/member-action";
import { type ClientMessage, toClientMessages } from "@/lib/message-view";
import { enforceUsageLimit } from "@/lib/rate-limit";
import { endPairsBetween } from "@/modules/goals";
import {
  deleteOwnMessage,
  hasConversation,
  sendMessage,
  setMemberBlocked,
} from "@/modules/messages";

const memberId = z.string().trim().min(1);
const sendSchema = z.object({ memberId, body: z.string() });
const deleteSchema = z.object({ messageId: z.string().trim().min(1) });
const blockSchema = z.object({ memberId, blocked: z.boolean() });

export async function sendMessageAction(
  rawInput: unknown
): Promise<ActionResult<ClientMessage>> {
  return asMember(
    sendSchema,
    rawInput,
    "Não foi possível enviar a mensagem.",
    async ({ memberId, body }, { runtime, user }) => {
      if (!(await hasConversation(runtime.db, user.id, memberId))) {
        await enforceUsageLimit(runtime.db, "conversation", user.id);
      }
      await enforceUsageLimit(runtime.db, "message", user.id);
      const message = await sendMessage(runtime.db, user.id, memberId, body);
      return { ok: true, data: toClientMessages([message], user.id)[0] };
    }
  );
}

export async function deleteMessageAction(
  rawInput: unknown
): Promise<ActionResult> {
  return asMember(
    deleteSchema,
    rawInput,
    "Não foi possível apagar a mensagem.",
    ({ messageId }, { runtime, user }) =>
      deleteOwnMessage(runtime.db, user.id, messageId)
  );
}

export async function setMemberBlockedAction(
  rawInput: unknown
): Promise<ActionResult> {
  return asMember(
    blockSchema,
    rawInput,
    "Não foi possível mudar o bloqueio.",
    async ({ memberId, blocked }, { runtime, user }) => {
      await setMemberBlocked(runtime.db, user.id, memberId, blocked);
      if (blocked) {
        await endPairsBetween(runtime.db, user.id, memberId);
      }
    }
  );
}
