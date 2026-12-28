import { NextResponse } from "next/server";
import { RateLimitError } from "@/lib/rate-limit";
import { CommunityError } from "@/modules/community";
import { GoalError } from "@/modules/goals";
import { IdentityError } from "@/modules/identity";
import { LiveError } from "@/modules/lives";
import { MediaError } from "@/modules/media";
import { MessageError } from "@/modules/messages";

export const PRIVATE_NO_STORE_HEADER = "private, no-store";

export function privateNoStoreHeaders(
  extra?: Record<string, string>
): Headers {
  const headers = new Headers(extra);
  headers.set("Cache-Control", PRIVATE_NO_STORE_HEADER);
  return headers;
}

export function jsonNoStore(
  body: unknown,
  init?: { status?: number; headers?: Record<string, string> }
): NextResponse {
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: privateNoStoreHeaders(init?.headers),
  });
}

export function withPrivateNoStore(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", PRIVATE_NO_STORE_HEADER);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function isHttpsRequest(request: Request, envUrl?: string): boolean {
  if (request.url.startsWith("https://")) {
    return true;
  }
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto === "https") {
    return true;
  }
  if (envUrl?.startsWith("https://")) {
    return true;
  }
  return false;
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof IdentityError) {
    return jsonNoStore(
      { error: error.code, message: error.message },
      { status: error.status }
    );
  }
  if (error instanceof RateLimitError) {
    return jsonNoStore(
      { error: "RATE_LIMITED", message: error.message },
      {
        status: error.status,
        headers: { "Retry-After": String(error.retryAfterSeconds) },
      }
    );
  }
  if (error instanceof MediaError) {
    const extraHeaders: Record<string, string> | undefined =
      error.code === "RATE_LIMITED" &&
      typeof error.details?.retryAfterSeconds === "number"
        ? { "Retry-After": String(error.details.retryAfterSeconds) }
        : undefined;
    return jsonNoStore(
      { error: error.code, message: error.message },
      { status: error.status, headers: extraHeaders }
    );
  }
  if (
    error instanceof CommunityError ||
    error instanceof GoalError ||
    error instanceof LiveError ||
    error instanceof MessageError
  ) {
    return jsonNoStore(
      { error: error.code, message: error.message },
      { status: error.status }
    );
  }

  // Nao vaza stack trace, queries ou secrets em erros inesperados.
  const name = error instanceof Error ? error.name : "UnknownError";
  console.error(JSON.stringify({ event: "api_unhandled_error", name }));
  return jsonNoStore(
    {
      error: "INTERNAL_ERROR",
      message: "Não foi possível concluir a solicitação agora.",
    },
    { status: 500 }
  );
}
