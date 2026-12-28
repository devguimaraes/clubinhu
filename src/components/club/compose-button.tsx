"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import {
  type ComposeKind,
  type PostStarter,
  useCompose,
} from "./compose-provider";

export function ComposeButton({
  kind = "post",
  starter,
  size = "lg",
  variant,
  className,
  children,
}: {
  kind?: ComposeKind;
  starter?: PostStarter;
  children: string;
} & Pick<ComponentProps<typeof Button>, "size" | "variant" | "className">) {
  return (
    <Button
      size={size}
      variant={variant}
      className={className}
      onClick={useCompose(kind, starter)}
    >
      {children}
    </Button>
  );
}
