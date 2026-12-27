"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Some dentro da secao que ja mostra a mesma informacao. */
export function HideWithin({
  path,
  children,
}: {
  path: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  return pathname === path || pathname.startsWith(`${path}/`) ? null : children;
}
