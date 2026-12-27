"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  DELETE_ACCOUNT_WORD,
  SEGMENTS,
  UPLOAD_LIMITS,
} from "@/db/constants";
import { getActionErrorMessage } from "@/lib/presentation";
import { enforceUsageLimit } from "@/lib/rate-limit";
import {
  getRuntimeContext,
  getServerSessionContext,
  requireServerAdmin,
  requireServerCardholder,
  requireServerMember,
} from "@/lib/runtime";
import {
  createComment,
  createPost,
  deleteComment,
  deletePost,
  projectFieldsSchema,
  setPostExternalShare,
  setPostPinned,
  setPostSaved,
  toggleLike,
  updateComment,
  updatePost,
} from "@/modules/community";
import { deleteUserAccountLgpd } from "@/modules/compliance";
import {
  IdentityError,
  isHandleAvailable,
  profileInputSchema,
  upsertProfile,
} from "@/modules/identity";
import {
  isAllowedGiphyUrl,
  registerGiphyAsset,
} from "@/modules/media";
import {
  createReport,
  createReportInputSchema,
} from "@/modules/moderation";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  /** Campo que precisa de correcao, quando da para saber. */
  field?: string;
  data?: T;
}

const giphyAttachmentInputSchema = z.object({
  externalUrl: z
    .string()
    .trim()
    .refine((url) => isAllowedGiphyUrl(url), {
      message: "URL do GIF inválida. Use apenas links oficiais do GIPHY.",
    }),
  sizeBytes: z.number().int().nonnegative().optional(),
  width: z.number().int().positive().max(20_000).optional(),
  height: z.number().int().positive().max(20_000).optional(),
});

const createPostActionSchema = z.object({
  topicId: z
    .string()
    .trim()
    .min(1, "Escolha um tópico para publicar.")
    .optional(),
  project: projectFieldsSchema.optional(),
  body: z
    .string()
    .trim()
    .max(5000, "O post pode ter no máximo 5.000 caracteres.")
    .default(""),
  mediaAssetIds: z
    .array(z.string().uuid("Identificador de mídia inválido."))
    .max(UPLOAD_LIMITS.post.maxFiles)
    .default([]),
  giphyAttachments: z
    .array(giphyAttachmentInputSchema)
    .max(UPLOAD_LIMITS.post.maxFiles)
    .default([]),
  segment: z.enum(SEGMENTS).nullable().default(null),
  allowExternalShare: z.boolean().default(false),
});

const externalShareSchema = z.object({
  postId: z.string().trim().min(1, "Post inválido."),
  allow: z.boolean(),
});

const updatePostActionSchema = z.object({
  postId: z.string().trim().min(1, "Post inválido."),
  body: z
    .string()
    .trim()
    .min(1, "O texto do post não pode ficar vazio.")
    .max(5000, "O post pode ter no máximo 5.000 caracteres."),
  project: projectFieldsSchema.optional(),
  mediaAssetIds: z
    .array(z.string().uuid("Identificador de mídia inválido."))
    .max(UPLOAD_LIMITS.post.maxFiles)
    .optional(),
});

const postIdSchema = z.object({
  postId: z.string().trim().min(1, "Post inválido."),
});

const togglePinSchema = z.object({
  postId: z.string().trim().min(1, "Post inválido."),
  pinned: z.boolean(),
});

const savePostSchema = z.object({
  postId: z.string().trim().min(1, "Post inválido."),
  saved: z.boolean(),
});

const toggleLikeActionSchema = z.object({
  targetType: z.enum(["post", "comment"]),
  targetId: z.string().trim().min(1, "Alvo inválido."),
});

const createCommentActionSchema = z.object({
  postId: z.string().trim().min(1, "Post inválido."),
  parentCommentId: z.string().trim().min(1).nullable().optional(),
  body: z
    .string()
    .trim()
    .max(3000, "O comentário pode ter no máximo 3.000 caracteres.")
    .default(""),
  mediaAssetId: z.string().uuid("Identificador de mídia inválido.").nullable().optional(),
  giphyAttachment: giphyAttachmentInputSchema.nullable().optional(),
});

const updateCommentActionSchema = z.object({
  commentId: z.string().trim().min(1, "Comentário inválido."),
  postId: z.string().trim().min(1, "Post inválido."),
  body: z
    .string()
    .trim()
    .min(1, "O comentário não pode ficar vazio.")
    .max(3000, "O comentário pode ter no máximo 3.000 caracteres."),
});

const deleteCommentActionSchema = z.object({
  commentId: z.string().trim().min(1, "Comentário inválido."),
  postId: z.string().trim().min(1, "Post inválido."),
});

const deleteAccountSchema = z.object({
  confirmation: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(
      z.literal(DELETE_ACCOUNT_WORD, {
        error: `Digite ${DELETE_ACCOUNT_WORD} para confirmar.`,
      })
    ),
});

export async function upsertProfileAction(
  rawInput: unknown
): Promise<ActionResult<{ handle: string }>> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerMember({ runtime });

    const parsed = profileInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      const [issue] = parsed.error.issues;
      return {
        ok: false,
        error: issue?.message ?? "Revise os dados do seu perfil.",
        field: issue?.path[0]?.toString(),
      };
    }

    const profile = await upsertProfile(
      runtime.db,
      session.user.id,
      parsed.data
    );

    revalidatePath("/onboarding");
    revalidatePath("/conta/perfil");
    revalidatePath("/busca");
    revalidatePath(`/membros/${profile.handle}`);
    revalidatePath("/feed");

    return { ok: true, data: { handle: profile.handle } };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível salvar seu perfil agora."
      ),
      field:
        error instanceof IdentityError && error.code === "HANDLE_TAKEN"
          ? "handle"
          : undefined,
    };
  }
}

export async function checkHandleAction(
  rawHandle: unknown
): Promise<ActionResult<{ available: boolean }>> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerMember({ runtime });
    return {
      ok: true,
      data: {
        available:
          typeof rawHandle === "string" &&
          (await isHandleAvailable(runtime.db, session.user.id, rawHandle)),
      },
    };
  } catch (error) {
    return { ok: false, error: getActionErrorMessage(error) };
  }
}

export async function setPostSavedAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerMember({ runtime });
    const parsed = savePostSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Post inválido." };
    }
    await setPostSaved(
      runtime.db,
      session.user.id,
      parsed.data.postId,
      parsed.data.saved
    );
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(error, "Não foi possível salvar agora."),
    };
  }
}

export async function createPostAction(
  rawInput: unknown
): Promise<ActionResult<{ postId: string }>> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerCardholder({ runtime });

    const parsed = createPostActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          "Revise os dados do post.",
      };
    }

    const totalMediaCount =
      parsed.data.mediaAssetIds.length + parsed.data.giphyAttachments.length;
    if (totalMediaCount > UPLOAD_LIMITS.post.maxFiles) {
      return {
        ok: false,
        error: `Você pode anexar no máximo ${UPLOAD_LIMITS.post.maxFiles} arquivos por post.`,
      };
    }

    if (parsed.data.body.length === 0 && totalMediaCount === 0) {
      return {
        ok: false,
        error: "Escreva um texto ou adicione uma mídia para publicar.",
      };
    }

    await enforceUsageLimit(runtime.db, "post", session.user.id);

    const registeredGiphyIds: string[] = [];
    for (const gif of parsed.data.giphyAttachments) {
      const asset = await registerGiphyAsset(runtime.db, session.user.id, {
        purpose: "post",
        externalUrl: gif.externalUrl,
        sizeBytes: gif.sizeBytes,
        width: gif.width,
        height: gif.height,
      });
      registeredGiphyIds.push(asset.mediaAssetId);
    }

    const created = await createPost(
      runtime.db,
      session.user.id,
      {
        topicId: parsed.data.topicId,
        project: parsed.data.project,
        body: parsed.data.body,
        mediaAssetIds: [...parsed.data.mediaAssetIds, ...registeredGiphyIds],
        segment: parsed.data.segment,
        allowExternalShare: parsed.data.allowExternalShare,
      },
      {
        mediaStorage: runtime.mediaStorage,
        extractLinkPreview: true,
      }
    );

    revalidatePath("/feed");
    revalidatePath("/vitrine");
    revalidatePath("/busca");

    return { ok: true, data: { postId: created.id } };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível publicar o post agora."
      ),
    };
  }
}

export async function updatePostAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerMember({ runtime });

    const parsed = updatePostActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          "Revise o texto do post.",
      };
    }

    await enforceUsageLimit(runtime.db, "edit", session.user.id);

    const { postId, ...changes } = parsed.data;
    await updatePost(runtime.db, session.user.id, postId, changes, {
      mediaStorage: runtime.mediaStorage,
      extractLinkPreview: true,
    });

    revalidatePath("/feed");
    revalidatePath("/vitrine");
    revalidatePath(`/posts/${postId}`);
    revalidatePath("/busca");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível editar o post."
      ),
    };
  }
}

export async function setPostExternalShareAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerMember({ runtime });

    const parsed = externalShareSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Post inválido." };
    }

    await setPostExternalShare(
      runtime.db,
      session.user.id,
      parsed.data.postId,
      parsed.data.allow
    );

    revalidatePath("/feed");
    revalidatePath(`/posts/${parsed.data.postId}`);

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível mudar a permissão agora."
      ),
    };
  }
}

export async function deletePostAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerMember({ runtime });

    const parsed = postIdSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Post inválido." };
    }

    await deletePost(
      runtime.db,
      { userId: session.user.id, role: session.user.role },
      parsed.data.postId
    );

    revalidatePath("/feed");
    revalidatePath("/vitrine");
    revalidatePath(`/posts/${parsed.data.postId}`);
    revalidatePath("/busca");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível apagar o post."
      ),
    };
  }
}

export async function togglePostPinAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerAdmin({ runtime });

    const parsed = togglePinSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Dados inválidos para fixar o post." };
    }

    await setPostPinned(
      runtime.db,
      { userId: session.user.id, role: session.user.role },
      parsed.data.postId,
      parsed.data.pinned
    );

    revalidatePath("/feed");
    revalidatePath(`/posts/${parsed.data.postId}`);

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível atualizar a fixação."
      ),
    };
  }
}

export async function toggleLikeAction(
  rawInput: unknown
): Promise<ActionResult<{ liked: boolean; likeCount: number }>> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerCardholder({ runtime });

    const parsed = toggleLikeActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Alvo de curtida inválido." };
    }

    const result = await toggleLike(runtime.db, session.user.id, parsed.data);
    revalidatePath("/feed");
    revalidatePath("/vitrine");

    return {
      ok: true,
      data: {
        liked: result.liked,
        likeCount: result.count,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(error, "Não foi possível curtir agora."),
    };
  }
}

export async function createCommentAction(
  rawInput: unknown
): Promise<ActionResult<{ commentId: string }>> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerCardholder({ runtime });

    const parsed = createCommentActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Revise seu comentário.",
      };
    }

    if (parsed.data.mediaAssetId && parsed.data.giphyAttachment) {
      return {
        ok: false,
        error: "Anexe apenas uma imagem ou GIF por comentário.",
      };
    }

    await enforceUsageLimit(runtime.db, "comment", session.user.id);

    let finalMediaAssetId: string | null = parsed.data.mediaAssetId ?? null;
    if (parsed.data.giphyAttachment) {
      const gifAsset = await registerGiphyAsset(runtime.db, session.user.id, {
        purpose: "comment",
        externalUrl: parsed.data.giphyAttachment.externalUrl,
        sizeBytes: parsed.data.giphyAttachment.sizeBytes,
        width: parsed.data.giphyAttachment.width,
        height: parsed.data.giphyAttachment.height,
      });
      finalMediaAssetId = gifAsset.mediaAssetId;
    }

    if (parsed.data.body.length === 0 && !finalMediaAssetId) {
      return {
        ok: false,
        error: "Escreva um comentário ou adicione uma mídia.",
      };
    }

    const created = await createComment(
      runtime.db,
      session.user.id,
      {
        postId: parsed.data.postId,
        parentCommentId: parsed.data.parentCommentId ?? null,
        body: parsed.data.body,
        mediaAssetId: finalMediaAssetId,
      },
      { mediaStorage: runtime.mediaStorage }
    );

    revalidatePath(`/posts/${parsed.data.postId}`);
    revalidatePath("/feed");

    return { ok: true, data: { commentId: created.id } };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível publicar o comentário."
      ),
    };
  }
}

export async function updateCommentAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerMember({ runtime });

    const parsed = updateCommentActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Revise o texto do comentário.",
      };
    }

    await updateComment(
      runtime.db,
      session.user.id,
      parsed.data.commentId,
      { body: parsed.data.body }
    );

    revalidatePath(`/posts/${parsed.data.postId}`);

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível editar o comentário."
      ),
    };
  }
}

export async function deleteCommentAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerMember({ runtime });

    const parsed = deleteCommentActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Comentário inválido." };
    }

    await deleteComment(
      runtime.db,
      { userId: session.user.id, role: session.user.role },
      parsed.data.commentId
    );

    revalidatePath(`/posts/${parsed.data.postId}`);
    revalidatePath("/feed");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível remover o comentário."
      ),
    };
  }
}

export async function createReportAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const runtime = await getRuntimeContext();
    const session = await requireServerMember({ runtime });

    const parsed = createReportInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Dados da denúncia inválidos.",
      };
    }

    await enforceUsageLimit(runtime.db, "report", session.user.id);
    await createReport(runtime.db, session.user.id, parsed.data, {
      emailSender: runtime.emailSender,
      adminAlertEmail: runtime.adminAlertEmail ?? undefined,
    });

    revalidatePath("/admin/denuncias");
    revalidatePath("/admin");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível enviar a denúncia agora."
      ),
    };
  }
}

// Acessivel inclusive para User suspenso (direito de eliminacao LGPD, ADR-0006).
export async function deleteAccountLgpdAction(
  rawInput: unknown
): Promise<ActionResult> {
  const parsed = deleteAccountSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        `Digite ${DELETE_ACCOUNT_WORD} para confirmar.`,
    };
  }

  try {
    const runtime = await getRuntimeContext();
    const session = await getServerSessionContext({ runtime });

    await deleteUserAccountLgpd(
      runtime.db,
      runtime.mediaStorage,
      session.user.id
    );
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "Não foi possível excluir sua conta agora."
      ),
    };
  }

  redirect("/entrar?conta=excluida");
}
