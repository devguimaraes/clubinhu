import { z } from "zod";
import {
  handleApiError,
  isHttpsRequest,
  jsonNoStore,
  privateNoStoreHeaders,
  withPrivateNoStore,
} from "@/lib/api-response";
import { SEGMENTS } from "@/db/constants";
import { INVITE_COOKIE_NAME } from "@/lib/auth";
import { toClientMessages } from "@/lib/message-view";
import { resolveAvatarUrls } from "@/lib/presentation";
import { sha256Hex } from "@/lib/crypto";
import { createD1RateLimiter, enforceUsageLimit } from "@/lib/rate-limit";
import type { RuntimeContext } from "@/lib/runtime";
import {
  countNewPostsSince,
  getPostLinkPreviewImage,
  topicSlugSchema,
} from "@/modules/community";
import { exportUserData } from "@/modules/compliance";
import {
  invitationCodeSchema,
  requireMember,
  requireUser,
  suggestMembers,
  type SessionResolver,
  validatePublicInvitation,
} from "@/modules/identity";
import { getLive, listLiveMessages } from "@/modules/lives";
import {
  createMediaUploadIntent,
  presignUploadInputSchema,
  searchGiphyGifs,
} from "@/modules/media";
import {
  getRoom,
  getRoomSince,
  getUnreadMessages,
  listOlderMessages,
  markConversationSeen,
} from "@/modules/messages";
import { countNewNotices, markNoticesSeen } from "@/modules/notices";

const MAX_TIMESTAMP_MS = 8_640_000_000_000_000;
const INVITE_COOKIE_MAX_AGE_SECONDS = 15 * 60;

const gifSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, "Digite um termo para buscar GIFs.")
    .max(80, "A busca pode ter no máximo 80 caracteres."),
  limit: z.coerce
    .number()
    .int("O limite precisa ser um número inteiro.")
    .min(1, "O limite mínimo é 1.")
    .max(25, "O limite máximo é 25.")
    .default(12),
  offset: z.coerce
    .number()
    .int("O offset precisa ser um número inteiro.")
    .min(0, "O offset não pode ser negativo.")
    .max(500, "O offset máximo é 500.")
    .default(0),
});

const memberSuggestionsQuerySchema = z.string().trim().min(1).max(30);

const seenUntilSchema = z.object({
  until: z.number().int().positive().max(MAX_TIMESTAMP_MS),
});

const feedUpdatesQuerySchema = z.object({
  since: z.coerce
    .number()
    .int("O parâmetro since precisa ser um timestamp inteiro em milissegundos.")
    .nonnegative("O parâmetro since não pode ser negativo.")
    .max(MAX_TIMESTAMP_MS, "Timestamp inválido."),
  topicSlug: topicSlugSchema.optional(),
  segment: z.enum(SEGMENTS).optional(),
});

const claimInvitationBodySchema = z.object({
  code: invitationCodeSchema,
});

export async function handleMediaPresignPost(
  request: Request,
  runtime: Pick<RuntimeContext, "db" | "mediaStorage"> & {
    auth: SessionResolver;
  }
): Promise<Response> {
  try {
    const member = await requireMember({
      auth: runtime.auth,
      db: runtime.db,
      headers: request.headers,
    });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonNoStore(
        {
          error: "INVALID_JSON",
          message: "Corpo da requisição inválido.",
        },
        { status: 400 }
      );
    }

    const parsed = presignUploadInputSchema.safeParse(body);
    if (!parsed.success) {
      return jsonNoStore(
        {
          error: "VALIDATION_ERROR",
          message:
            parsed.error.issues[0]?.message ?? "Parâmetros de upload inválidos.",
        },
        { status: 400 }
      );
    }

    await enforceUsageLimit(runtime.db, "upload", member.user.id);
    const intent = await createMediaUploadIntent(
      runtime.db,
      runtime.mediaStorage,
      member.user.id,
      parsed.data
    );

    // Nunca retornar storageKey interno ao cliente.
    return jsonNoStore({
      mediaAssetId: intent.mediaAssetId,
      uploadUrl: intent.uploadUrl,
      method: intent.method,
      expiresAt: intent.expiresAt.toISOString(),
      headers: intent.headers,
      mimeType: intent.mimeType,
      sizeBytes: intent.sizeBytes,
      purpose: intent.purpose,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function handleGifsSearchGet(
  request: Request,
  runtime: Pick<RuntimeContext, "db" | "giphyApiKey"> & {
    auth: SessionResolver;
  },
  options?: { fetchImpl?: typeof fetch }
): Promise<Response> {
  try {
    const member = await requireMember({
      auth: runtime.auth,
      db: runtime.db,
      headers: request.headers,
    });

    const url = new URL(request.url);
    const parsed = gifSearchQuerySchema.safeParse({
      q: url.searchParams.get("q") ?? "",
      limit: url.searchParams.get("limit") ?? undefined,
      offset: url.searchParams.get("offset") ?? undefined,
    });

    if (!parsed.success) {
      return jsonNoStore(
        {
          error: "VALIDATION_ERROR",
          message:
            parsed.error.issues[0]?.message ?? "Parâmetros de busca inválidos.",
        },
        { status: 400 }
      );
    }

    if (!runtime.giphyApiKey) {
      return jsonNoStore(
        {
          error: "SERVICE_UNAVAILABLE",
          message: "Busca de GIFs temporariamente indisponível.",
        },
        { status: 503 }
      );
    }

    const rateLimiter = createD1RateLimiter(runtime.db, {
      prefix: "giphy_search",
      maxRequests: 30,
      windowMs: 60_000,
    });

    const result = await searchGiphyGifs({
      apiKey: runtime.giphyApiKey,
      userId: member.user.id,
      query: parsed.data.q,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
      rateLimiter,
      fetchImpl: options?.fetchImpl,
    });

    return jsonNoStore(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function handleFeedUpdatesGet(
  request: Request,
  runtime: Pick<RuntimeContext, "db"> & { auth: SessionResolver }
): Promise<Response> {
  try {
    await requireMember({
      auth: runtime.auth,
      db: runtime.db,
      headers: request.headers,
    });

    const url = new URL(request.url);
    const rawSince = url.searchParams.get("since");
    if (rawSince === null || rawSince.trim() === "") {
      return jsonNoStore(
        {
          error: "VALIDATION_ERROR",
          message: "O parâmetro since é obrigatório.",
        },
        { status: 400 }
      );
    }

    const rawTopicSlug = url.searchParams.get("topicSlug");
    const parsed = feedUpdatesQuerySchema.safeParse({
      since: rawSince,
      topicSlug:
        rawTopicSlug && rawTopicSlug.trim().length > 0
          ? rawTopicSlug
          : undefined,
      segment: url.searchParams.get("segment") ?? undefined,
    });

    if (!parsed.success) {
      return jsonNoStore(
        {
          error: "VALIDATION_ERROR",
          message:
            parsed.error.issues[0]?.message ??
            "Parâmetros de atualização inválidos.",
        },
        { status: 400 }
      );
    }

    const count = await countNewPostsSince(
      runtime.db,
      new Date(parsed.data.since),
      parsed.data
    );

    return jsonNoStore({
      count,
      checkedAt: Date.now(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/** Sugestoes enquanto a pessoa digita um @. */
export async function handleMemberSuggestionsGet(
  request: Request,
  runtime: Pick<RuntimeContext, "db" | "mediaStorage"> & {
    auth: SessionResolver;
  }
): Promise<Response> {
  try {
    const { user } = await requireMember({
      auth: runtime.auth,
      db: runtime.db,
      headers: request.headers,
    });
    const parsed = memberSuggestionsQuerySchema.safeParse(
      new URL(request.url).searchParams.get("q")
    );
    if (!parsed.success) {
      return jsonNoStore(
        { error: "INVALID_INPUT", message: "Dados inválidos." },
        { status: 400 }
      );
    }
    const members = await suggestMembers(runtime.db, user.id, parsed.data);
    const avatars = await resolveAvatarUrls(
      runtime,
      members.map((member) => member.avatarMediaId)
    );
    return jsonNoStore({
      members: members.map(({ userId, handle, displayName, avatarMediaId }) => ({
        userId,
        handle,
        displayName,
        avatarUrl: avatarMediaId ? (avatars.get(avatarMediaId) ?? null) : null,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/** Avisos e mensagens numa chamada so: ela se repete com a tela aberta. */
export async function handleNoticeCountGet(
  request: Request,
  runtime: Pick<RuntimeContext, "db"> & { auth: SessionResolver }
): Promise<Response> {
  try {
    const { user } = await requireMember({
      auth: runtime.auth,
      db: runtime.db,
      headers: request.headers,
    });
    const [count, messages] = await Promise.all([
      countNewNotices(runtime.db, user.id),
      getUnreadMessages(runtime.db, user.id),
    ]);
    return jsonNoStore({ count, messages });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * Marca como lido ate a hora em que a pagina foi montada: o que chegou depois
 * segue novo. Nao e server action porque a resposta dela redesenha a pagina,
 * que tiraria o destaque dos avisos novos e marcaria tudo de novo.
 */
export async function handleNoticesSeenPost(
  request: Request,
  runtime: Pick<RuntimeContext, "db"> & { auth: SessionResolver }
): Promise<Response> {
  try {
    const { user } = await requireMember({
      auth: runtime.auth,
      db: runtime.db,
      headers: request.headers,
    });
    const body: unknown = await request.json().catch(() => null);
    const parsed = seenUntilSchema.safeParse(body);
    if (!parsed.success) {
      return jsonNoStore(
        { error: "INVALID_INPUT", message: "Dados inválidos." },
        { status: 400 }
      );
    }
    await markNoticesSeen(
      runtime.db,
      user.id,
      new Date(Math.min(parsed.data.until, Date.now()))
    );
    return withPrivateNoStore(new Response(null, { status: 204 }));
  } catch (error) {
    return handleApiError(error);
  }
}

/** Estado da sala, lido de tempos em tempos por quem esta nela (ADR-0011). */
export async function handleLiveRoomGet(
  request: Request,
  runtime: Pick<RuntimeContext, "db"> & { auth: SessionResolver },
  liveId: string
): Promise<Response> {
  try {
    await requireMember({
      auth: runtime.auth,
      db: runtime.db,
      headers: request.headers,
    });
    const [live, messages] = await Promise.all([
      getLive(runtime.db, liveId),
      listLiveMessages(runtime.db, liveId),
    ]);
    if (!live) {
      return jsonNoStore(
        { error: "NOT_FOUND", message: "Live não encontrada." },
        { status: 404 }
      );
    }
    return jsonNoStore({
      status: live.status,
      laughCount: live.laughCount,
      heartCount: live.heartCount,
      messages,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

const conversationQuerySchema = z.object({
  desde: z.coerce.number().int().min(0).optional(),
  antes: z.coerce.number().int().min(0).max(MAX_TIMESTAMP_MS).optional(),
  id: z.string().min(1).max(64).optional(),
});

/**
 * Sem parametro, o fim da conversa. Com `desde`, 204 se nada mudou. Com `antes`
 * e `id`, a pagina anterior a essa mensagem.
 */
export async function handleConversationGet(
  request: Request,
  runtime: Pick<RuntimeContext, "db"> & { auth: SessionResolver },
  otherId: string
): Promise<Response> {
  try {
    const { user } = await requireMember({
      auth: runtime.auth,
      db: runtime.db,
      headers: request.headers,
    });
    const parsed = conversationQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams)
    );
    if (!parsed.success) {
      return jsonNoStore(
        { error: "INVALID_INPUT", message: "Dados inválidos." },
        { status: 400 }
      );
    }
    const { desde, antes, id } = parsed.data;
    if (antes !== undefined && id) {
      const older = await listOlderMessages(runtime.db, user.id, otherId, {
        at: new Date(antes),
        id,
      });
      return jsonNoStore({
        ...older,
        messages: toClientMessages(older.messages, user.id),
      });
    }
    const room =
      desde === undefined
        ? await getRoom(runtime.db, user.id, otherId)
        : await getRoomSince(runtime.db, user.id, otherId, desde);
    return room
      ? jsonNoStore({
          ...room,
          messages: toClientMessages(room.messages, user.id),
        })
      : withPrivateNoStore(new Response(null, { status: 204 }));
  } catch (error) {
    return handleApiError(error);
  }
}

/** Marca como lida e devolve o que ainda falta ler nas outras conversas. */
export async function handleConversationSeenPost(
  request: Request,
  runtime: Pick<RuntimeContext, "db"> & { auth: SessionResolver },
  otherId: string
): Promise<Response> {
  try {
    const { user } = await requireMember({
      auth: runtime.auth,
      db: runtime.db,
      headers: request.headers,
    });
    const body: unknown = await request.json().catch(() => null);
    const parsed = seenUntilSchema.safeParse(body);
    if (!parsed.success) {
      return jsonNoStore(
        { error: "INVALID_INPUT", message: "Dados inválidos." },
        { status: 400 }
      );
    }
    await markConversationSeen(
      runtime.db,
      user.id,
      otherId,
      new Date(Math.min(parsed.data.until, Date.now()))
    );
    return jsonNoStore(await getUnreadMessages(runtime.db, user.id));
  } catch (error) {
    return handleApiError(error);
  }
}

/** A foto da previa de link de um Post, servida pelo proprio site. */
export async function handleLinkPreviewImageGet(
  request: Request,
  runtime: Pick<RuntimeContext, "db"> & {
    auth: SessionResolver;
    fetchImpl?: typeof fetch;
  },
  postId: string
): Promise<Response> {
  try {
    await requireMember({
      auth: runtime.auth,
      db: runtime.db,
      headers: request.headers,
    });
    const image = await getPostLinkPreviewImage(runtime.db, postId, {
      fetchImpl: runtime.fetchImpl,
    });
    if (!image) {
      return jsonNoStore(
        { error: "NOT_FOUND", message: "Prévia sem imagem." },
        { status: 404 }
      );
    }
    return new Response(image.bytes, {
      headers: {
        "Content-Type": image.mimeType,
        // So no navegador do Member: cache compartilhado furaria o login.
        "Cache-Control": "private, max-age=604800, immutable",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function handleAccountExportGet(
  request: Request,
  runtime: Pick<RuntimeContext, "db"> & { auth: SessionResolver }
): Promise<Response> {
  try {
    // Acessivel inclusive para User suspenso (direito de portabilidade LGPD).
    const sessionContext = await requireUser({
      auth: runtime.auth,
      db: runtime.db,
      headers: request.headers,
    });

    const exported = await exportUserData(runtime.db, sessionContext.user.id);
    if (!exported) {
      return jsonNoStore(
        {
          error: "NOT_FOUND",
          message: "Não foi possível localizar os dados da sua conta.",
        },
        { status: 404 }
      );
    }

    return new Response(JSON.stringify(exported, null, 2), {
      status: 200,
      headers: privateNoStoreHeaders({
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="grupinho-dados.json"',
      }),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function handleInvitationClaimPost(
  request: Request,
  runtime: Pick<RuntimeContext, "db" | "env">
): Promise<Response> {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonNoStore(
        {
          valid: false,
          status: "invalid_request",
          message: "Corpo da requisição inválido.",
        },
        { status: 400 }
      );
    }

    const parsed = claimInvitationBodySchema.safeParse(body);
    if (!parsed.success) {
      return jsonNoStore(
        {
          valid: false,
          status: "not_found",
          message: "Código de convite inválido.",
        },
        { status: 400 }
      );
    }

    const ip = request.headers.get("cf-connecting-ip") ?? "local";
    await enforceUsageLimit(runtime.db, "invite", await sha256Hex(ip));

    // Projecao publica estrita: nunca expoe note, id, criador ou contadores internos.
    const validation = await validatePublicInvitation(
      runtime.db,
      parsed.data.code
    );

    if (!validation.valid) {
      const statusCode = validation.status === "not_found" ? 404 : 409;
      return jsonNoStore(
        {
          valid: false,
          status: validation.status,
        },
        { status: statusCode }
      );
    }

    const secure = isHttpsRequest(request, runtime.env.BETTER_AUTH_URL);
    const cookieParts = [
      `${INVITE_COOKIE_NAME}=${encodeURIComponent(parsed.data.code)}`,
      "Path=/",
      `Max-Age=${INVITE_COOKIE_MAX_AGE_SECONDS}`,
      "HttpOnly",
      "SameSite=Lax",
      ...(secure ? ["Secure"] : []),
    ];

    return jsonNoStore(
      {
        valid: true,
        status: "valid",
        expiresAt: validation.expiresAt?.toISOString() ?? null,
      },
      {
        headers: {
          "Set-Cookie": cookieParts.join("; "),
        },
      }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
