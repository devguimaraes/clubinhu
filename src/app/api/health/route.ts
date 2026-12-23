import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getAccessMode } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  let accessModeSource: Record<string, string | undefined> = process.env;

  try {
    const { env } = await getCloudflareContext({ async: true });
    if (env && typeof env.ACCESS_MODE === "string") {
      accessModeSource = {
        ...process.env,
        ACCESS_MODE: env.ACCESS_MODE,
      };
    }
  } catch {
    // Fora do runtime Workers (ex.: execucao local via next start), usa process.env.
  }

  try {
    const accessMode = getAccessMode(accessModeSource);
    return NextResponse.json(
      { status: "ok", accessMode },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { status: "error", error: "invalid_environment" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
