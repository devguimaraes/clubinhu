import type { ReactNode } from "react";
import Link from "@/components/link";

/** Pergunta curta com um link no fim: "Já tem conta? Entrar". */
export function EntryLink({
  question,
  href,
  children,
}: {
  question?: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <p className="text-center text-sm text-muted-foreground">
      {question ? `${question} ` : null}
      <Link
        href={href}
        className="inline-flex min-h-11 items-center font-semibold text-foreground underline underline-offset-4"
      >
        {children}
      </Link>
    </p>
  );
}
