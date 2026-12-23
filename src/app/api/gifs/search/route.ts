import { handleGifsSearchGet } from "@/lib/api-handlers";
import { getRuntimeContext } from "@/lib/runtime";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const runtime = await getRuntimeContext();
  return handleGifsSearchGet(request, runtime);
}
