import Link from "@/components/link";
import { getRuntimeContactEmail } from "@/lib/runtime";
import { cn } from "@/lib/utils";

const LINK =
  "inline-flex min-h-11 items-center underline-offset-4 outline-none hover:underline focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring";

/** Regras, privacidade e contato, no fim da landing e nas configuracoes. */
export async function SiteLinks({ className }: { className?: string }) {
  const contactEmail = await getRuntimeContactEmail();
  return (
    <ul className={cn("flex flex-wrap gap-x-6", className)}>
      <li>
        <Link href="/regras" className={LINK}>
          Regras
        </Link>
      </li>
      <li>
        <Link href="/privacidade" className={LINK}>
          Privacidade
        </Link>
      </li>
      {contactEmail ? (
        <li>
          <a href={`mailto:${contactEmail}`} className={LINK}>
            Falar com a gente
          </a>
        </li>
      ) : null}
    </ul>
  );
}
