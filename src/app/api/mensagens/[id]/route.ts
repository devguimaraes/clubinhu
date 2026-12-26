import {
  handleConversationGet,
  handleConversationSeenPost,
} from "@/lib/api-handlers";
import { getRuntimeContext } from "@/lib/runtime";

export const dynamic = "force-dynamic";

/** `id` e o da outra pessoa: cada dupla tem uma conversa so. */
interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(
  request: Request,
  { params }: Context
): Promise<Response> {
  const [{ id }, runtime] = await Promise.all([params, getRuntimeContext()]);
  return handleConversationGet(request, runtime, id);
}

export async function POST(
  request: Request,
  { params }: Context
): Promise<Response> {
  const [{ id }, runtime] = await Promise.all([params, getRuntimeContext()]);
  return handleConversationSeenPost(request, runtime, id);
}
