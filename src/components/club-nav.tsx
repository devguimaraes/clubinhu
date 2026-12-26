"use client";

import Link from "@/components/link";
import { LinkPending } from "@/components/link-pending";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  GalleryVerticalEnd,
  House,
  type LucideIcon,
  Mail,
  Plus,
  Radio,
  Search,
  Shield,
  SpellCheck,
  Target,
  UserRound,
} from "lucide-react";
import { useCompose } from "@/components/club/compose-provider";
import { MemberAvatar } from "@/components/club/member-avatar";
import { MessageBadge, NoticeBadge } from "@/components/club/notices-provider";
import { SignOutButton } from "@/components/club/sign-out-button";
import { TopicIcon, topicHref } from "@/components/club/topic-icon";
import { SiteBrand } from "@/components/site-brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import type { ClientAuthorSummary } from "@/lib/presentation";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const TIMELINE: NavItem = { href: "/feed", label: "Timeline", icon: House };
const SEARCH: NavItem = { href: "/busca", label: "Explorar", icon: Search };
const SHOWCASE: NavItem = {
  href: "/vitrine",
  label: "Vitrine",
  icon: GalleryVerticalEnd,
};
const WORD_GAME: NavItem = {
  href: "/palavrinha",
  label: "Palavrinha",
  icon: SpellCheck,
};
const GOALS: NavItem = { href: "/metas", label: "Metas", icon: Target };
const LIVES: NavItem = { href: "/lives", label: "Lives", icon: Radio };
const MESSAGES: NavItem = {
  href: "/mensagens",
  label: "Mensagens",
  icon: Mail,
};
const NOTICES: NavItem = { href: "/avisos", label: "Avisos", icon: Bell };
const ADMIN: NavItem = { href: "/admin", label: "Admin", icon: Shield };

export interface ClubViewer {
  id: string;
  isAdmin: boolean;
  author: ClientAuthorSummary;
}

/** Sem carteirinha ainda, "Você" leva para o cadastro dela. */
export function ownProfileHref(author: ClientAuthorSummary): string {
  return author.handle ? `/membros/${author.handle}` : "/onboarding";
}

function isActiveRoute(
  pathname: string,
  href: string,
  ownHref: string
): boolean {
  if (href === SEARCH.href) {
    return (
      pathname === href ||
      (pathname.startsWith("/membros/") && pathname !== ownHref)
    );
  }
  if (href === ownHref) {
    return pathname === href || pathname.startsWith("/conta/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

const LINK_CLASSES =
  "flex min-h-11 items-center gap-3.5 rounded-xl px-3 font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring aria-[current]:bg-accent aria-[current]:font-bold aria-[current]:text-accent-foreground has-[[data-pending]]:bg-accent has-[[data-pending]]:font-bold has-[[data-pending]]:text-accent-foreground";

/** Coluna fixa a partir de `md`. */
export function ClubSidebar({
  viewer,
  topics,
  hasWordGame,
}: {
  viewer: ClubViewer;
  topics: readonly { id: string; slug: string; name: string }[];
  /** So com uma palavra no ar. */
  hasWordGame: boolean;
}) {
  const pathname = usePathname();
  const selectedTopic = useSearchParams().get("topico");
  const openCompose = useCompose();
  const ownHref = ownProfileHref(viewer.author);
  // Um projeto aberto pela Vitrine continua marcado nela, nao na Timeline.
  const [lastList, setLastList] = useState(TIMELINE.href);
  if (
    lastList !== pathname &&
    (pathname === TIMELINE.href || pathname === SHOWCASE.href)
  ) {
    setLastList(pathname);
  }
  const place = pathname.startsWith("/posts/") ? lastList : pathname;
  const items = [
    TIMELINE,
    SEARCH,
    SHOWCASE,
    ...(hasWordGame ? [WORD_GAME] : []),
    GOALS,
    LIVES,
    MESSAGES,
    NOTICES,
    { href: ownHref, label: "Você", icon: UserRound },
  ];
  const onTopic = pathname === "/feed" && selectedTopic !== null;

  const link = (item: NavItem) => (
    <Link
      key={item.href}
      href={item.href}
      aria-current={
        isActiveRoute(place, item.href, ownHref) &&
        !(item === TIMELINE && onTopic)
          ? "page"
          : undefined
      }
      className={LINK_CLASSES}
    >
      <item.icon className="size-5 shrink-0" aria-hidden="true" />
      {item.label}
      {item === NOTICES ? <NoticeBadge /> : null}
      {item === MESSAGES ? <MessageBadge /> : null}
      <LinkPending />
    </Link>
  );

  return (
    <aside className="glide glide-pill sticky top-0 isolate hidden h-dvh w-60 shrink-0 flex-col gap-4 overflow-y-auto border-r py-5 pr-4 md:flex">
      <div className="px-3">
        <SiteBrand href="/feed" />
      </div>

      <nav aria-label="Navegação da comunidade" className="space-y-0.5">
        {items.map(link)}
      </nav>

      <Button size="lg" onClick={openCompose} className="shrink-0">
        <Plus className="size-5" aria-hidden="true" />
        Novo post
      </Button>

      <nav aria-labelledby="sidebar-topics">
        <h2 id="sidebar-topics" className="px-3 pb-1 text-[0.9375rem] font-bold">
          Tópicos
        </h2>
        {topics.map((topic) => (
          <Link
            key={topic.id}
            href={topicHref(topic.slug)}
            aria-current={
              pathname === "/feed" && selectedTopic === topic.slug
                ? "page"
                : undefined
            }
            className={cn(LINK_CLASSES, "text-[0.9375rem]")}
          >
            <TopicIcon slug={topic.slug} className="size-[1.1875rem] shrink-0" />
            <span className="truncate">{topic.name}</span>
            <LinkPending />
          </Link>
        ))}
      </nav>

      <div className="mt-auto space-y-1">
        {viewer.isAdmin ? link(ADMIN) : null}
        <div className="flex items-center justify-between">
          <SignOutButton className="h-11" />
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
}

const TAB_CLASSES =
  "group flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset aria-[current]:font-bold aria-[current]:text-foreground has-[[data-pending]]:font-bold has-[[data-pending]]:text-foreground";

/** Onde o campo de texto ocupa o rodape do celular no lugar da barra. */
const TYPING_PLACES = ["/posts/", "/lives/", "/mensagens/"];

/** Barra do rodape no celular. */
export function ClubTabBar({ viewer }: { viewer: ClubViewer }) {
  const pathname = usePathname();
  const openCompose = useCompose();
  const ownHref = ownProfileHref(viewer.author);

  if (TYPING_PLACES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  // No celular a Vitrine e as Metas nao tem aba propria: a porta e o Explorar.
  const place = [SHOWCASE.href, GOALS.href].some((href) =>
    pathname.startsWith(href)
  )
    ? SEARCH.href
    : pathname;
  const current = (href: string) =>
    isActiveRoute(place, href, ownHref) ? ("page" as const) : undefined;
  const tab = (item: NavItem) => (
    <Link
      href={item.href}
      aria-current={current(item.href)}
      className={TAB_CLASSES}
    >
      <item.icon className="tab-icon size-[1.375rem]" aria-hidden="true" />
      {item.label}
      <LinkPending />
    </Link>
  );

  return (
    <nav
      aria-label="Navegação da comunidade"
      className="glide sticky bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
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
        <Link
          href={ownHref}
          aria-current={current(ownHref)}
          className={TAB_CLASSES}
        >
          <MemberAvatar
            author={viewer.author}
            fallbackSeed={viewer.id}
            className="tab-icon size-[1.375rem]"
          />
          Você
          <LinkPending />
        </Link>
      </div>
    </nav>
  );
}
