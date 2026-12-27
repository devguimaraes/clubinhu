"use server";

import { headers } from "next/headers";
import { sha256Hex } from "@/lib/crypto";
import { getActionErrorMessage } from "@/lib/presentation";
import { checkD1RateLimit } from "@/lib/rate-limit";
import { getRuntimeContext, getRuntimeSiteOrigin } from "@/lib/runtime";
import { leaveWaitlistPath, waitlistJoinedEmail } from "@/lib/waitlist-emails";
import { joinWaitlist, leaveWaitlist } from "@/modules/identity";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 60 * 60 * 1000;

export interface WaitlistFormState {
  status: "idle" | "done" | "error";
  error?: string;
  /** Endereco para sair da lista, mostrado logo depois do pedido. */
  leaveHref?: string;
}

/**
 * Quem repete um e-mail recebe um endereco que nao apaga nada: devolver o do
 * primeiro pedido deixaria qualquer pessoa tirar outra da lista, e nao devolver
 * nenhum contaria que o e-mail ja estava nela.
 */
function joined(entryId: string = crypto.randomUUID()): WaitlistFormState {
  return { status: "done", leaveHref: leaveWaitlistPath(entryId) };
}

export async function joinWaitlistAction(
  _previous: WaitlistFormState,
  formData: FormData
): Promise<WaitlistFormState> {
  // Campo invisivel: so robo preenche. Responde como se tivesse dado certo.
  if (formData.get("site")) {
    return joined();
  }

  try {
    const [runtime, requestHeaders] = await Promise.all([
      getRuntimeContext(),
      headers(),
    ]);

    // Guarda so o hash do IP, e so enquanto durar a janela.
    const ip = requestHeaders.get("cf-connecting-ip") ?? "local";
    const limit = await checkD1RateLimit(runtime.db, {
      key: `waitlist:${await sha256Hex(ip)}`,
      maxRequests: MAX_ATTEMPTS,
      windowMs: WINDOW_MS,
    });
    if (!limit.allowed) {
      return {
        status: "error",
        error: "Muitas tentativas daqui. Tente de novo daqui a uma hora.",
      };
    }

    const { created } = await joinWaitlist(runtime.db, {
      name: formData.get("name"),
      email: formData.get("email"),
      consent: formData.get("consent") === "on",
    });

    if (created) {
      try {
        await runtime.emailSender.send(
          waitlistJoinedEmail(
            created,
            await getRuntimeSiteOrigin(),
            created.id
          )
        );
      } catch {
        // O lugar na lista ja esta guardado; o aviso por e-mail e um extra.
        console.error(JSON.stringify({ event: "waitlist_email_failed" }));
      }
    }

    return joined(created?.id);
  } catch (error) {
    return {
      status: "error",
      error: getActionErrorMessage(
        error,
        "Não deu para anotar agora. Tente de novo em instantes."
      ),
    };
  }
}

export async function leaveWaitlistAction(
  _previous: WaitlistFormState,
  formData: FormData
): Promise<WaitlistFormState> {
  const id = formData.get("id");
  if (typeof id !== "string" || id.length === 0) {
    return { status: "error", error: "Este link está incompleto." };
  }
  try {
    const runtime = await getRuntimeContext();
    await leaveWaitlist(runtime.db, id);
    return { status: "done" };
  } catch {
    return {
      status: "error",
      error: "Não deu para apagar agora. Tente de novo em instantes.",
    };
  }
}
