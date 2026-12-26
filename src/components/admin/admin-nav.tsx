"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const ADMIN_ITEMS = [
  { href: "/admin", label: "Visão geral" },
  { href: "/admin/convites", label: "Convites" },
  { href: "/admin/lista", label: "Lista de espera" },
  { href: "/admin/membros", label: "Membros" },
  { href: "/admin/denuncias", label: "Denúncias" },
  { href: "/admin/lives", label: "Lives" },
  { href: "/admin/palavrinha", label: "Palavrinha" },
  { href: "/admin/topicos", label: "Tópicos" },
  { href: "/admin/design-system", label: "Design system" },
] as const;

export function AdminNav() {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement | null>(null);

  // No celular a lista rola, e a aba atual podia abrir fora da tela.
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && active) {
      nav.scrollLeft =
        active.offsetLeft -
        nav.offsetLeft -
        (nav.clientWidth - active.offsetWidth) / 2;
    }
  }, [pathname]);

  return (
    <nav
      ref={navRef}
      aria-label="Navegação administrativa"
      className="flex gap-1 overflow-x-auto pb-1"
    >
      {ADMIN_ITEMS.map((item) => {
        const active =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-11 shrink-0 items-center rounded-md px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
              active
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
