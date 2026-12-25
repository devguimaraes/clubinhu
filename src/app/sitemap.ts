import type { MetadataRoute } from "next";
import { getRuntimeSiteOrigin } from "@/lib/runtime";

export const dynamic = "force-dynamic";

/** So a landing: o resto do site e fechado ou e formulario. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [{ url: `${await getRuntimeSiteOrigin()}/` }];
}
