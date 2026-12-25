import { redirect } from "next/navigation";
import { readParam, type SearchParams } from "@/lib/search-params";

/** O diretorio agora fica no Explorar; o endereco antigo continua valendo. */
export default async function MembersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const query = readParam(params.q);
  const niche = readParam(params.nicho);
  redirect(
    `/busca?${new URLSearchParams({
      ver: "pessoas",
      ...(query ? { q: query } : {}),
      ...(niche ? { nicho: niche } : {}),
    }).toString()}`
  );
}
