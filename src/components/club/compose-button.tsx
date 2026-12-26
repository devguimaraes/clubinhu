"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { type ComposeKind, useCompose } from "./compose-provider";

export function ComposeButton({
  kind = "post",
  size = "lg",
  variant,
  className,
  children,
}: {
  kind?: ComposeKind;
  children: string;
} & Pick<ComponentProps<typeof Button>, "size" | "variant" | "className">) {
  return (
    <Button
      size={size}
      variant={variant}
      className={className}
      onClick={useCompose(kind)}
    >
      {children}
    </Button>
  );
}
