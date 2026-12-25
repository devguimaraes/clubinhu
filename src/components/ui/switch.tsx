"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/** Liga e desliga na hora. A area de toque passa de 44px pelo `before`. */
function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "group relative inline-flex h-8 w-13 shrink-0 items-center rounded-full bg-input p-1 outline-none transition-colors before:absolute before:-inset-1.5 focus-visible:ring-[3px] focus-visible:ring-ring disabled:opacity-50 data-[state=checked]:bg-primary",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block h-6 w-6 rounded-full bg-white shadow-sm transition-[translate,width] duration-300 ease-spring group-active:w-7.5 data-[state=checked]:translate-x-5 group-active:data-[state=checked]:translate-x-3.5 motion-reduce:transition-none" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
