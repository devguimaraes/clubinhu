import type { ReactNode } from "react";
import { Logo } from "@/components/brand";
import Link from "@/components/link";
import { SiteFooter } from "@/components/landing/site-footer";
import { cn } from "@/lib/utils";
import { LANDING_WRAP } from "./styles";

/** Pagina publica so de texto: regras e privacidade. */
export function TextPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className={cn(LANDING_WRAP, "flex h-16 items-center")}>
        <Link
          href="/"
          className="flex min-h-11 items-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          <Logo className="w-32" />
        </Link>
      </header>
      <main className={cn(LANDING_WRAP, "pt-8 pb-20 sm:pt-14")}>
        <div className="max-w-2xl space-y-10 text-[1.0625rem] leading-relaxed text-pretty">
          <div className="space-y-3">
            <h1 className="text-4xl leading-tight font-extrabold sm:text-5xl">
              {title}
            </h1>
            <p className="text-lg text-muted-foreground">{intro}</p>
          </div>
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function TextSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
      <h2 className="text-2xl leading-tight font-extrabold">{title}</h2>
      {children}
    </section>
  );
}
