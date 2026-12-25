import Link from "@/components/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

export function PageTitle({
  title,
  backHref,
  actions,
}: {
  title: string;
  backHref?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center gap-2">
      {backHref ? (
        <Link
          href={backHref}
          aria-label="Voltar"
          className="-ml-3 flex size-11 shrink-0 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          <ArrowLeft className="size-[1.375rem]" aria-hidden="true" />
        </Link>
      ) : null}
      <h1 className="min-w-0 flex-1 text-2xl font-extrabold">{title}</h1>
      {actions}
    </div>
  );
}
