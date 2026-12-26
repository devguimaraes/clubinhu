import type { MetadataRoute } from "next";
import { getRuntimeSiteOrigin } from "@/lib/runtime";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const origin = await getRuntimeSiteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api/",
        "/avisos",
        "/busca",
        "/conta",
        "/convite/",
        "/feed",
        "/lista/",
        "/lives",
        "/membros",
        "/onboarding",
        "/posts/",
        "/vitrine",
      ],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
