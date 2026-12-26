"use client";

import Link from "@/components/link";
import { TabLabel } from "@/components/link-pending";
import { useEffect, useRef } from "react";
import { LayoutGrid } from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { softScroll } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { TopicIcon, topicHref, topicTint } from "./topic-icon";

export interface TopicTabItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}

export interface TopicTabsProps {
  topics: readonly TopicTabItem[];
  selectedSlug?: string;
}

export function TopicTabs({ topics, selectedSlug }: TopicTabsProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const placedRef = useRef(false);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const active = scroller?.querySelector<HTMLElement>("[aria-current]");
    if (scroller && active) {
      scroller.scrollTo({
        left:
          active.offsetLeft - (scroller.clientWidth - active.offsetWidth) / 2,
        behavior: placedRef.current ? softScroll() : "auto",
      });
      placedRef.current = true;
    }
  }, [selectedSlug]);

  const tabs = [
    { key: "all", href: "/feed", label: "Todos", active: !selectedSlug },
    ...topics.map((topic) => ({
      key: topic.id,
      href: topicHref(topic.slug),
      label: topic.name,
      active: topic.slug === selectedSlug,
    })),
  ];

  return (
    <nav
      aria-label="Filtrar por tópico"
      className="sticky top-14 z-30 -mx-4 flex border-b bg-background md:top-0 md:mx-0"
    >
      <div
        ref={scrollerRef}
        className="glide glide-line relative flex min-w-0 flex-1 gap-5 overflow-x-auto px-4 [scrollbar-width:none] md:px-0"
      >
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={tab.active ? "page" : undefined}
            className={cn(
              "relative flex h-11 shrink-0 items-center text-[0.9375rem] font-medium whitespace-nowrap text-muted-foreground outline-none after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:origin-center after:scale-x-0 after:rounded-t-full after:bg-primary after:transition-transform after:duration-300 after:ease-spring hover:text-foreground focus-visible:underline focus-visible:underline-offset-4",
              tab.active && "font-bold text-foreground after:scale-x-100",
              "has-[[data-pending]]:font-bold has-[[data-pending]]:text-foreground"
            )}
          >
            <TabLabel>{tab.label}</TabLabel>
          </Link>
        ))}
      </div>

      <Sheet>
        <SheetTrigger className="flex h-11 shrink-0 items-center gap-1.5 border-l px-3.5 text-sm font-semibold outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring">
          <LayoutGrid className="size-4" aria-hidden="true" />
          Tópicos
        </SheetTrigger>
        <SheetContent title="Tópicos">
          <ul className="space-y-0.5">
            {topics.map((topic, index) => {
              const active = topic.slug === selectedSlug;
              return (
                <li key={topic.id}>
                  <SheetClose asChild>
                    <Link
                      href={topicHref(topic.slug)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3.5 rounded-xl p-2.5 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring",
                        active && "bg-accent"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-11 shrink-0 items-center justify-center rounded-xl text-brand-ink",
                          topicTint(index)
                        )}
                      >
                        <TopicIcon slug={topic.slug} className="size-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block leading-tight font-bold">
                          {topic.name}
                        </span>
                        {topic.description ? (
                          <span className="block text-sm leading-snug text-muted-foreground">
                            {topic.description}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </SheetClose>
                </li>
              );
            })}
          </ul>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
