import { handleNoticeCountGet, handleNoticesSeenPost } from "@/lib/api-handlers";
import { getRuntimeContext } from "@/lib/runtime";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  return handleNoticeCountGet(request, await getRuntimeContext());
}

export async function POST(request: Request): Promise<Response> {
  return handleNoticesSeenPost(request, await getRuntimeContext());
}
