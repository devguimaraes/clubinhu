import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";

export interface SiteHeaderProps {
  homeHref?: string;
  badgeText?: string;
  navigation?: ReactNode;
  actions?: ReactNode;
}

export function SiteHeader({
  homeHref = "/",
  badgeText,
  navigation,
  actions,
}: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href={homeHref}
            className="flex shrink-0 items-center gap-2 rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span
              aria-hidden="true"
              className="flex size-6 items-center justify-center rounded-md bg-primary font-mono text-xs font-semibold text-primary-foreground"
            >
              c
            </span>
            <span className="font-mono text-sm font-semibold tracking-tight">
              clubinhu
            </span>
          </Link>
          {badgeText ? (
            <Badge variant="secondary" className="hidden sm:inline-flex">
              {badgeText}
            </Badge>
          ) : null}
          {navigation ? (
            <div className="hidden md:flex md:items-center">{navigation}</div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {actions}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
