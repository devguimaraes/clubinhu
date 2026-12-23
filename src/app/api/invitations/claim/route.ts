import { handleInvitationClaimPost } from "@/lib/api-handlers";
import { getRuntimeContext } from "@/lib/runtime";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const runtime = await getRuntimeContext();
  return handleInvitationClaimPost(request, runtime);
}
