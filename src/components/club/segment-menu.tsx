"use client";

import { Check, ChevronDown } from "lucide-react";
import Link from "@/components/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SEGMENT_LABELS, type Segment, SEGMENTS } from "@/db/constants";

/** Filtro por segmento de uma lista, guardado no endereco. */
export function SegmentMenu({
  current,
  hrefs,
}: {
  current: Segment | undefined;
  /** Endereco da lista sem filtro e com cada segmento. */
  hrefs: Record<Segment | "all", string>;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={
          current
            ? `Segmento: ${SEGMENT_LABELS[current]}`
            : "Filtrar por segmento"
        }
        className="-mr-2 flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-medium max-[22rem]:text-[0.8125rem] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring data-[active]:font-bold data-[active]:text-foreground"
        data-active={current ? "" : undefined}
      >
        {current ? SEGMENT_LABELS[current] : "Segmento"}
        <ChevronDown className="size-4" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {(["all", ...SEGMENTS] as const).map((option) => {
          const isCurrent = option === (current ?? "all");
          return (
            <DropdownMenuItem key={option} asChild>
              <Link
                href={hrefs[option]}
                scroll={false}
                aria-current={isCurrent ? "true" : undefined}
              >
                {option === "all" ? "Todos" : SEGMENT_LABELS[option]}
                {isCurrent ? (
                  <Check className="ml-auto" aria-hidden="true" />
                ) : null}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
