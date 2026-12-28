import type { ReactNode } from "react";
import { SiteBrand } from "@/components/site-brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface SiteHeaderProps {
  homeHref?: string;
  badgeText?: string;
  actions?: ReactNode;
  showThemeToggle?: boolean;
  /** Largura, para alinhar com a pagina. */
  className?: string;
}

export function SiteHeader({
  homeHref = "/",
  badgeText,
  actions,
  showThemeToggle = true,
  className,
}: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div
        className={cn(
          "mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6",
          className
        )}
      >
        <div className="flex min-w-0 items-center gap-4">
          <SiteBrand href={homeHref} />
          {badgeText ? (
            <Badge variant="secondary" className="hidden sm:inline-flex">
              {badgeText}
            </Badge>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {actions}
          {showThemeToggle ? <ThemeToggle /> : null}
        </div>
      </div>
    </header>
  );
}
