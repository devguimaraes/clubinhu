import type { Metadata } from "next";
import { Search } from "lucide-react";
import { AdminHeading } from "@/components/admin/admin-heading";
import { MembersManager } from "@/components/admin/members-manager";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getRuntimeContext } from "@/lib/runtime";
import {
  readPage,
  readParam,
  type SearchParams,
} from "@/lib/search-params";
import { requireAdminOrRedirect } from "@/lib/server-guards";
import { listMembersForAdmin } from "@/modules/moderation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Membros (admin)",
};

const MEMBERS_PER_PAGE = 30;

export default async function AdminMembersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [params, runtime] = await Promise.all([
    searchParams,
    getRuntimeContext(),
  ]);
  const admin = await requireAdminOrRedirect("/admin/membros", runtime);
  const query = readParam(params.busca).slice(0, 100);
  const page = readPage(params.pagina);
  // "Mostrar mais" soma a pagina seguinte, em vez de trocar uma pela outra.
  const shown = page * MEMBERS_PER_PAGE;
  const members = await listMembersForAdmin(
    runtime.db,
    { userId: admin.user.id, role: admin.user.role },
    { query, limit: shown + 1, offset: 0 }
  );
  const next = new URLSearchParams({
    ...(query ? { busca: query } : {}),
    pagina: String(page + 1),
  });

  return (
    <div className="space-y-6">
      <AdminHeading title="Membros" />
      <form
        action="/admin/membros"
        method="get"
        role="search"
        className="relative max-w-md"
      >
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          key={query}
          type="search"
          name="busca"
          aria-label="Buscar membro"
          defaultValue={query}
          placeholder="Nome, arroba ou e-mail"
          maxLength={100}
          autoCapitalize="none"
          enterKeyHint="search"
          className="h-12 rounded-full pl-11"
        />
      </form>

      {members.length > 0 ? (
        <MembersManager
          members={members.slice(0, shown)}
          currentAdminId={admin.user.id}
        />
      ) : (
        <p className="py-10 text-center text-muted-foreground">
          Nada encontrado para &quot;{query}&quot;.
        </p>
      )}

      {members.length > shown ? (
        <Button variant="secondary" className="h-11" asChild>
          <Link href={`/admin/membros?${next}`} scroll={false}>
            Mostrar mais
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
