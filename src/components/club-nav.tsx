"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  MessageSquare,
  Radio,
  Search,
  Shield,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: typeof MessageSquare;
  adminOnly?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: "/feed", label: "Timeline", icon: MessageSquare },
  { href: "/membros", label: "Membros", icon: Users },
  { href: "/busca", label: "Busca", icon: Search },
  { href: "/lives", label: "Lives", icon: Radio },
  { href: "/admin", label: "Admin", icon: Shield, adminOnly: true },
];

export interface ClubNavProps {
  isAdmin?: boolean;
  variant?: "desktop" | "mobile";
}

function isActiveRoute(pathname: string, href: string): boolean {
  if (href === "/feed") {
    return pathname === "/feed" || pathname.startsWith("/posts/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function ClubNav({ isAdmin = false, variant = "desktop" }: ClubNavProps) {
  const pathname = usePathname();
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  if (variant === "mobile") {
    return (
      <nav
        aria-label="Navegação da comunidade"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur md:hidden"
      >
        <ul className="mx-auto flex h-14 max-w-5xl items-center justify-around px-2">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = isActiveRoute(pathname, item.href);
            return (
              <li key={item.href} className="flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-[11px] font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  return (
    <nav aria-label="Navegação da comunidade" className="flex items-center gap-1">
      {visibleItems.map((item) => {
        const Icon = item.icon;
        const active = isActiveRoute(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              active
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
