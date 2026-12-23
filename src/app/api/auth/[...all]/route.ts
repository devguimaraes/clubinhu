import { withPrivateNoStore } from "@/lib/api-response";
import { getRuntimeContext } from "@/lib/runtime";

export const dynamic = "force-dynamic";

async function handleAuthRequest(request: Request): Promise<Response> {
  const { auth } = await getRuntimeContext();
  const response = await auth.handler(request);
  return withPrivateNoStore(response);
}

export async function GET(request: Request): Promise<Response> {
  return handleAuthRequest(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleAuthRequest(request);
}
