"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";

export function GoogleButton({
  className,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "children" | "size" | "type">) {
  return (
    <Button type="button" size="lg" className={className} {...props}>
      {props.loading ? null : (
        <Image src="/logos/google.svg" alt="" width={20} height={20} />
      )}
      Continuar com Google
    </Button>
  );
}

export function OrWithEmail() {
  return (
    <div className="flex items-center gap-3 text-sm text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      ou com e-mail
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
