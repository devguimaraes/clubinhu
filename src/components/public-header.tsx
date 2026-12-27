import { ArrowLeft } from "lucide-react";
import Link from "@/components/link";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";

/** Topo das paginas abertas: quem ja esta na conta volta para a timeline. */
export function PublicHeader({
  signedIn,
  path,
  className,
}: {
  signedIn: boolean;
  /** Para voltar aqui depois de entrar. */
  path: string;
  className?: string;
}) {
  return (
    <SiteHeader
      homeHref={signedIn ? "/feed" : "/"}
      className={className}
      actions={
        <Button variant="ghost" className="h-11" asChild>
          {signedIn ? (
            <Link href="/feed">
              <ArrowLeft aria-hidden="true" />
              Timeline
            </Link>
          ) : (
            <Link href={`/entrar?next=${encodeURIComponent(path)}`}>Entrar</Link>
          )}
        </Button>
      }
    />
  );
}
