"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionErrorMessage } from "@/lib/presentation";
import { getRuntimeContext, requireServerAdmin } from "@/lib/runtime";
import {
  archiveTopic,
  createTopic,
  createTopicInputSchema,
  updateTopic,
  updateTopicInputSchema,
} from "@/modules/community";
import { createInvitation, revokeInvitation } from "@/modules/identity";
import {
  resolveReport,
  resolveReportInputSchema,
  revokeUserSuspension,
  suspendUser,
  suspendUserInputSchema,
} from "@/modules/moderation";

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
    revalidatePath("/membros");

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
    revalidatePath("/membros");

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
