import type { MetadataRoute } from "next";
import { getRuntimeSiteOrigin } from "@/lib/runtime";
import { hasWordGame } from "@/lib/word-game";

export const dynamic = "force-dynamic";

/** A landing e o jogo, quando ha palavra: o resto e fechado ou e formulario. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, hasGame] = await Promise.all([
    getRuntimeSiteOrigin(),
    hasWordGame(),
  ]);
  const paths = hasGame ? ["/", "/palavrinha"] : ["/"];
  return paths.map((path) => ({ url: `${origin}${path}` }));
}
