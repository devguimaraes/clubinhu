import { handleLiveRoomGet } from "@/lib/api-handlers";
import { getRuntimeContext } from "@/lib/runtime";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const [{ id }, runtime] = await Promise.all([params, getRuntimeContext()]);
  return handleLiveRoomGet(request, runtime, id);
}
