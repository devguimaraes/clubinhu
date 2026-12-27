import type { MetadataRoute } from "next";
import { getRuntimeSiteOrigin } from "@/lib/runtime";
import { hasWordGame } from "@/lib/word-game";

export const dynamic = "force-dynamic";

/** Landing, regras, privacidade e o jogo, quando ha palavra. O resto e fechado. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, hasGame] = await Promise.all([
    getRuntimeSiteOrigin(),
    hasWordGame(),
  ]);
  const paths = [
    "/",
    ...(hasGame ? ["/palavrinha"] : []),
    "/regras",
    "/privacidade",
  ];
  return paths.map((path) => ({ url: `${origin}${path}` }));
}
