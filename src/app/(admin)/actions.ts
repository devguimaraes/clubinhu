"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionErrorMessage } from "@/lib/presentation";
import {
  getRuntimeContext,
  getRuntimeSiteOrigin,
  requireServerAdmin,
} from "@/lib/runtime";
import { sendLiveReminders } from "@/lib/live-reminders";
import { waitlistInviteEmail } from "@/lib/waitlist-emails";
import {
  archiveTopic,
  createTopic,
  createTopicInputSchema,
  updateTopic,
  updateTopicInputSchema,
} from "@/modules/community";
import {
  createInvitation,
  inviteFromWaitlist,
  removeFromWaitlist,
  revokeInvitation,
} from "@/modules/identity";
import {
  createLive,
  deleteLive,
  endLive,
  type LiveInput,
  openLive,
  updateLive,
} from "@/modules/lives";
import {
  resolveReport,
  resolveReportInputSchema,
  revokeUserSuspension,
  suspendUser,
  suspendUserInputSchema,
} from "@/modules/moderation";
import {
  deleteRound,
  scheduleWords,
  type ScheduleWordsInput,
  updateRound,
  type UpdateWordInput,
} from "@/modules/word-game";

export interface AdminActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

const createInvitationActionSchema = z.object({
  maxUses: z.coerce.number().int().min(1).max(1000).default(1),
  expiresInDays: z.coerce.number().int().min(1).max(365).default(7),
  note: z.string().trim().max(500).optional(),
});

const invitationIdSchema = z.object({
  invitationId: z.string().trim().min(1, "Convite inválido."),
});

const waitlistEntrySchema = z.object({
  entryId: z.string().trim().min(1, "Pessoa inválida."),
});

const revokeSuspensionSchema = z.object({
  targetUserId: z.string().trim().min(1, "Usuário inválido."),
});

const resolveReportActionSchema = resolveReportInputSchema.extend({
  reportId: z.string().trim().min(1, "Denúncia inválida."),
});

const updateTopicActionSchema = z.object({
  topicId: z.string().trim().min(1, "Tópico inválido."),
  payload: updateTopicInputSchema,
});

const archiveTopicActionSchema = z.object({
  topicId: z.string().trim().min(1, "Tópico inválido."),
  archived: z.boolean(),
});

export async function createInvitationAction(
  rawInput: unknown
): Promise<AdminActionResult<{ code: string }>> {
  try {
    const runtime = await getRuntimeContext();
    const admin = await requireServerAdmin({ runtime });

    const parsed = createInvitationActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Revise os dados do convite.",
      };
    }

    const created = await createInvitation(runtime.db, admin.user, {
      maxUses: parsed.data.maxUses,
      expiresInDays: parsed.data.expiresInDays,
      note: parsed.data.note || undefined,
    });

    revalidatePath("/admin/convites");
    revalidatePath("/admin");

    return { ok: true, data: { code: created.code } };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível criar o convite."
      ),
    };
  }
}

export async function revokeInvitationAction(
  rawInput: unknown
): Promise<AdminActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const admin = await requireServerAdmin({ runtime });

    const parsed = invitationIdSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Convite inválido." };
    }

    await revokeInvitation(runtime.db, admin.user, parsed.data.invitationId);

    revalidatePath("/admin/convites");
    revalidatePath("/admin");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível revogar o convite."
      ),
    };
  }
}

/** Gera o convite e tenta mandar por e-mail; o link volta para o Admin copiar. */
export async function inviteFromWaitlistAction(
  rawInput: unknown
): Promise<AdminActionResult<{ emailed: boolean; code: string }>> {
  try {
    const runtime = await getRuntimeContext();
    const admin = await requireServerAdmin({ runtime });

    const parsed = waitlistEntrySchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Pessoa inválida." };
    }

    const invite = await inviteFromWaitlist(
      runtime.db,
      admin.user,
      parsed.data.entryId
    );

    let emailed = true;
    try {
      await runtime.emailSender.send(
        waitlistInviteEmail(
          invite,
          await getRuntimeSiteOrigin(),
          parsed.data.entryId,
          invite.code,
          invite.expiresAt
        )
      );
    } catch {
      emailed = false;
    }

    revalidatePath("/admin/lista");
    revalidatePath("/admin/convites");
    revalidatePath("/admin");

    return { ok: true, data: { emailed, code: invite.code } };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(error, "Não foi possível convidar agora."),
    };
  }
}

export async function removeFromWaitlistAction(
  rawInput: unknown
): Promise<AdminActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const admin = await requireServerAdmin({ runtime });

    const parsed = waitlistEntrySchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Pessoa inválida." };
    }

    await removeFromWaitlist(runtime.db, admin.user, parsed.data.entryId);

    revalidatePath("/admin/lista");
    revalidatePath("/admin");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(error, "Não foi possível remover agora."),
    };
  }
}

export async function suspendUserAction(
  rawInput: unknown
): Promise<AdminActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const admin = await requireServerAdmin({ runtime });

    const parsed = suspendUserInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Revise os dados da suspensão.",
      };
    }

    await suspendUser(
      runtime.db,
      { userId: admin.user.id, role: admin.user.role },
      parsed.data,
      { emailSender: runtime.emailSender }
    );

    revalidatePath("/admin/membros");
    revalidatePath("/admin");
    revalidatePath("/busca");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível suspender a conta."
      ),
    };
  }
}

export async function revokeSuspensionAction(
  rawInput: unknown
): Promise<AdminActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const admin = await requireServerAdmin({ runtime });

    const parsed = revokeSuspensionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Usuário inválido." };
    }

    await revokeUserSuspension(
      runtime.db,
      { userId: admin.user.id, role: admin.user.role },
      parsed.data.targetUserId
    );

    revalidatePath("/admin/membros");
    revalidatePath("/admin");
    revalidatePath("/busca");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível revogar a suspensão."
      ),
    };
  }
}

export async function resolveReportAction(
  rawInput: unknown
): Promise<AdminActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const admin = await requireServerAdmin({ runtime });

    const parsed = resolveReportActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Dados inválidos para resolver denúncia." };
    }

    await resolveReport(
      runtime.db,
      { userId: admin.user.id, role: admin.user.role },
      parsed.data.reportId,
      { resolution: parsed.data.resolution }
    );

    revalidatePath("/admin/denuncias");
    revalidatePath("/admin");
    revalidatePath("/feed");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível resolver a denúncia."
      ),
    };
  }
}

export async function createTopicAction(
  rawInput: unknown
): Promise<AdminActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const admin = await requireServerAdmin({ runtime });

    const parsed = createTopicInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Revise os dados do tópico.",
      };
    }

    await createTopic(
      runtime.db,
      { userId: admin.user.id, role: admin.user.role },
      parsed.data
    );

    revalidatePath("/admin/topicos");
    revalidatePath("/admin");
    revalidatePath("/feed");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(error, "Não foi possível criar o tópico."),
    };
  }
}

export async function updateTopicAction(
  rawInput: unknown
): Promise<AdminActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const admin = await requireServerAdmin({ runtime });

    const parsed = updateTopicActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          "Revise os dados de atualização do tópico.",
      };
    }

    await updateTopic(
      runtime.db,
      { userId: admin.user.id, role: admin.user.role },
      parsed.data.topicId,
      parsed.data.payload
    );

    revalidatePath("/admin/topicos");
    revalidatePath("/feed");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível atualizar o tópico."
      ),
    };
  }
}

export async function archiveTopicAction(
  rawInput: unknown
): Promise<AdminActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const admin = await requireServerAdmin({ runtime });

    const parsed = archiveTopicActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Tópico inválido." };
    }

    await archiveTopic(
      runtime.db,
      { userId: admin.user.id, role: admin.user.role },
      parsed.data.topicId,
      parsed.data.archived
    );

    revalidatePath("/admin/topicos");
    revalidatePath("/admin");
    revalidatePath("/feed");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível alterar o status do tópico."
      ),
    };
  }
}

const liveIdSchema = z.object({ liveId: z.string().trim().min(1) });

async function withAdmin<T>(
  fallback: string,
  run: (
    runtime: Awaited<ReturnType<typeof getRuntimeContext>>,
    actor: { userId: string; role: "member" | "admin" }
  ) => Promise<T>
): Promise<AdminActionResult<T>> {
  try {
    const runtime = await getRuntimeContext();
    const { user } = await requireServerAdmin({ runtime });
    const data = await run(runtime, { userId: user.id, role: user.role });
    for (const path of ["/admin/lives", "/admin/palavrinha", "/lives", "/feed"]) {
      revalidatePath(path);
    }
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: getActionErrorMessage(error, fallback) };
  }
}

const roundIdSchema = z.object({
  roundId: z.string().trim().min(1, "Palavra inválida."),
});

export async function scheduleWordsAction(
  input: ScheduleWordsInput
): Promise<AdminActionResult<{ count: number }>> {
  return withAdmin(
    "Não foi possível marcar as palavras.",
    async (runtime, actor) => ({
      count: await scheduleWords(runtime.db, actor, input),
    })
  );
}

export async function updateRoundAction(
  input: UpdateWordInput
): Promise<AdminActionResult<void>> {
  return withAdmin("Não foi possível salvar a palavra.", (runtime, actor) =>
    updateRound(runtime.db, actor, input)
  );
}

export async function deleteRoundAction(
  rawInput: unknown
): Promise<AdminActionResult<void>> {
  return withAdmin("Não foi possível apagar a palavra.", (runtime, actor) =>
    deleteRound(runtime.db, actor, roundIdSchema.parse(rawInput).roundId)
  );
}

export async function saveLiveAction(
  liveId: string | null,
  input: LiveInput
): Promise<AdminActionResult<{ id: string }>> {
  return withAdmin("Não foi possível salvar a live.", async (runtime, actor) => {
    const live = liveId
      ? await updateLive(runtime.db, actor, liveId, input)
      : await createLive(runtime.db, actor, input);
    return { id: live.id };
  });
}

export async function openLiveAction(
  rawInput: unknown
): Promise<AdminActionResult<{ sent: number; failed: number }>> {
  return withAdmin("Não foi possível abrir a sala.", async (runtime, actor) => {
    const { liveId } = liveIdSchema.parse(rawInput);
    const live = await openLive(runtime.db, actor, liveId);
    return sendLiveReminders(
      runtime.db,
      runtime.emailSender,
      live,
      await getRuntimeSiteOrigin()
    );
  });
}

export async function endLiveAction(
  rawInput: unknown
): Promise<AdminActionResult<void>> {
  return withAdmin("Não foi possível encerrar.", async (runtime, actor) => {
    const { liveId } = liveIdSchema.parse(rawInput);
    await endLive(runtime.db, actor, liveId);
  });
}

export async function deleteLiveAction(
  rawInput: unknown
): Promise<AdminActionResult<void>> {
  return withAdmin("Não foi possível apagar a live.", async (runtime, actor) => {
    const { liveId } = liveIdSchema.parse(rawInput);
    await deleteLive(runtime.db, actor, liveId);
  });
}
