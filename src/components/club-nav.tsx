"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  type LucideIcon,
  Pencil,
  Plus,
  Radio,
  Search,
  Shield,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { useCompose } from "@/components/club/compose-provider";
import { MemberAvatar } from "@/components/club/member-avatar";
import { SignOutButton } from "@/components/club/sign-out-button";
import { SiteBrand } from "@/components/site-brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { ClientAuthorSummary } from "@/lib/presentation";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const TIMELINE: NavItem = { href: "/feed", label: "Timeline", icon: House };
const SEARCH: NavItem = { href: "/busca", label: "Explorar", icon: Search };
const LIVES: NavItem = { href: "/lives", label: "Lives", icon: Radio };
const MEMBERS: NavItem = { href: "/membros", label: "Membros", icon: Users };
const PRIVACY: NavItem = {
  href: "/conta/privacidade",
  label: "Privacidade",
  icon: ShieldCheck,
};
const ADMIN: NavItem = { href: "/admin", label: "Admin", icon: Shield };

export interface ClubViewer {
  id: string;
  isAdmin: boolean;
  author: ClientAuthorSummary;
}

function isActiveRoute(pathname: string, href: string): boolean {
  if (href === "/feed") {
    return pathname === "/feed" || pathname.startsWith("/posts/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Paginas da propria conta, reunidas em "Você" no celular. */
function accountItems({ author, isAdmin }: ClubViewer): NavItem[] {
  return [
    ...(author.handle
      ? [
          {
            href: `/membros/${author.handle}`,
            label: "Meu perfil",
            icon: UserRound,
          },
        ]
      : []),
    {
      href: "/onboarding",
      label: author.handle ? "Editar perfil" : "Completar perfil",
      icon: Pencil,
    },
    PRIVACY,
    ...(isAdmin ? [ADMIN] : []),
  ];
}

function MenuLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3.5 rounded-xl px-3 font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring",
        active && "bg-accent font-bold text-accent-foreground"
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
      {item.label}
    </Link>
  );
}

/** Coluna fixa a partir de `md`. */
export function ClubSidebar({ viewer }: { viewer: ClubViewer }) {
  const pathname = usePathname();
  const openCompose = useCompose();
  const profileHref = `/membros/${viewer.author.handle}`;

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-5 overflow-y-auto border-r py-5 pr-4 md:flex">
      <div className="px-3">
        <SiteBrand href="/feed" />
      </div>

      <nav aria-label="Navegação da comunidade" className="space-y-1">
        {[TIMELINE, SEARCH, LIVES, MEMBERS].map((item) => (
          <MenuLink
            key={item.href}
            item={item}
            active={
              isActiveRoute(pathname, item.href) &&
              !(item === MEMBERS && pathname === profileHref)
            }
          />
        ))}
      </nav>

      <Button size="lg" onClick={openCompose}>
        <Plus className="size-5" aria-hidden="true" />
        Novo post
      </Button>

      <nav aria-label="Sua conta" className="mt-auto space-y-1">
        {accountItems(viewer).map((item) => (
          <MenuLink
            key={item.href}
            item={item}
            active={isActiveRoute(pathname, item.href)}
          />
        ))}
      </nav>
      <div className="flex items-center justify-between border-t pt-3">
        <SignOutButton className="h-11" />
        <ThemeToggle />
      </div>
    </aside>
  );
}

const TAB_CLASSES =
  "group flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset aria-[current]:font-bold aria-[current]:text-foreground [&_svg]:transition-transform active:[&_svg]:scale-90";

/** Barra do rodape no celular. Na pagina do Post, o campo de comentar a troca. */
export function ClubTabBar({ viewer }: { viewer: ClubViewer }) {
  const pathname = usePathname();
  const openCompose = useCompose();

  if (pathname.startsWith("/posts/")) {
    return null;
  }

  const tab = (item: NavItem) => {
    const Icon = item.icon;
    return (
      <Link
        href={item.href}
        aria-current={isActiveRoute(pathname, item.href) ? "page" : undefined}
        className={TAB_CLASSES}
      >
        <Icon className="size-[1.375rem]" aria-hidden="true" />
        {item.label}
      </Link>
    );
  };

  return (
    <nav
      aria-label="Navegação da comunidade"
      className="sticky bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="flex h-16 px-1">
        {tab(TIMELINE)}
        {tab(SEARCH)}
        <button
          type="button"
          onClick={openCompose}
          aria-label="Novo post"
          className="group flex flex-1 items-center justify-center rounded-xl outline-none"
        >
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground transition-transform duration-200 ease-spring group-focus-visible:ring-[3px] group-focus-visible:ring-ring group-active:rotate-90">
            <Plus className="size-6" aria-hidden="true" />
          </span>
        </button>
        {tab(LIVES)}
        <Sheet>
          <SheetTrigger className={TAB_CLASSES}>
            <MemberAvatar
              author={viewer.author}
              fallbackSeed={viewer.id}
              className="size-[1.375rem]"
            />
            Você
          </SheetTrigger>
          <SheetContent title={viewer.author.displayName ?? "Você"}>
            <ul className="space-y-1">
              {[...accountItems(viewer), MEMBERS].map((item) => (
                <li key={item.href}>
                  <SheetClose asChild>
                    <Link
                      href={item.href}
                      className="flex min-h-12 items-center gap-3.5 rounded-xl px-2 font-medium outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
                    >
                      <item.icon className="size-5" aria-hidden="true" />
                      {item.label}
                    </Link>
                  </SheetClose>
                </li>
              ))}
            </ul>
            <div className="mt-3 border-t pt-3">
              <SignOutButton className="h-11" />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}
