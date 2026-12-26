"use server";

import { z } from "zod";
import type { ActionResult } from "@/app/(club)/actions";
import { GOAL_OUTCOMES, GOAL_VISIBILITIES } from "@/db/constants";
import { asMember } from "@/lib/member-action";
import { enforceUsageLimit } from "@/lib/rate-limit";
import {
  answerInvite,
  cancelInvite,
  checkIn,
  closeGoal,
  deleteOwnGoal,
  invitePartner,
  leavePair,
  saveGoal,
} from "@/modules/goals";

const id = z.string().trim().min(1);
const saveSchema = z.object({
  month: z.string(),
  body: z.string(),
  visibility: z.enum(GOAL_VISIBILITIES),
  /** Quem aceita um convite sem ter meta cria a meta e aceita de uma vez. */
  acceptInviteId: id.optional(),
});
const goalSchema = z.object({ goalId: id });
const checkInSchema = z.object({ note: z.string() });
const closeSchema = z.object({ goalId: id, outcome: z.enum(GOAL_OUTCOMES) });
const inviteSchema = z.object({ memberId: id, month: z.string() });
const cancelSchema = z.object({ inviteId: id });
const answerSchema = z.object({ inviteId: id, accept: z.boolean() });
const leaveSchema = z.object({ month: z.string() });

export async function saveGoalAction(rawInput: unknown): Promise<ActionResult> {
  return asMember(
    saveSchema,
    rawInput,
    "Não foi possível salvar a meta.",
    async ({ acceptInviteId, ...goal }, { runtime, user }) => {
      await enforceUsageLimit(runtime.db, "goal", user.id);
      await saveGoal(runtime.db, user.id, goal);
      if (acceptInviteId) {
        await answerInvite(runtime.db, user.id, {
          inviteId: acceptInviteId,
          accept: true,
        });
      }
    }
  );
}

export async function deleteGoalAction(
  rawInput: unknown
): Promise<ActionResult> {
  return asMember(
    goalSchema,
    rawInput,
    "Não foi possível apagar a meta.",
    ({ goalId }, { runtime, user }) =>
      deleteOwnGoal(runtime.db, user.id, goalId)
  );
}

export async function checkInAction(rawInput: unknown): Promise<ActionResult> {
  return asMember(
    checkInSchema,
    rawInput,
    "Não foi possível registrar a semana.",
    async ({ note }, { runtime, user }) => {
      await enforceUsageLimit(runtime.db, "goal", user.id);
      await checkIn(runtime.db, user.id, note);
    }
  );
}

export async function closeGoalAction(
  rawInput: unknown
): Promise<ActionResult> {
  return asMember(
    closeSchema,
    rawInput,
    "Não foi possível registrar o resultado.",
    ({ goalId, outcome }, { runtime, user }) =>
      closeGoal(runtime.db, user.id, goalId, outcome)
  );
}

export async function invitePartnerAction(
  rawInput: unknown
): Promise<ActionResult<{ status: "invited" | "paired" }>> {
  return asMember(
    inviteSchema,
    rawInput,
    "Não foi possível mandar o convite.",
    async (input, { runtime, user }) => {
      await enforceUsageLimit(runtime.db, "pairInvite", user.id);
      const status = await invitePartner(runtime.db, user.id, input);
      return { ok: true, data: { status } };
    }
  );
}

export async function cancelInviteAction(
  rawInput: unknown
): Promise<ActionResult> {
  return asMember(
    cancelSchema,
    rawInput,
    "Não foi possível cancelar o convite.",
    ({ inviteId }, { runtime, user }) =>
      cancelInvite(runtime.db, user.id, inviteId)
  );
}

export async function answerInviteAction(
  rawInput: unknown
): Promise<ActionResult> {
  return asMember(
    answerSchema,
    rawInput,
    "Não foi possível responder ao convite.",
    (input, { runtime, user }) => answerInvite(runtime.db, user.id, input)
  );
}

export async function leavePairAction(
  rawInput: unknown
): Promise<ActionResult> {
  return asMember(
    leaveSchema,
    rawInput,
    "Não foi possível sair da dupla.",
    ({ month }, { runtime, user }) => leavePair(runtime.db, user.id, month)
  );
}
