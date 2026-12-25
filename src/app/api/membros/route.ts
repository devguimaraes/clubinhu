import { handleMemberSuggestionsGet } from "@/lib/api-handlers";
import { getRuntimeContext } from "@/lib/runtime";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  return handleMemberSuggestionsGet(request, await getRuntimeContext());
}
