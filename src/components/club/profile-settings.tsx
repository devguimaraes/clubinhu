"use client";

import Link from "@/components/link";
import { Pencil, Settings, Shield, ShieldCheck } from "lucide-react";
import { SignOutButton } from "@/components/club/sign-out-button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";

const ITEMS = [
  { href: "/conta/perfil", label: "Editar perfil", icon: Pencil },
  { href: "/conta/privacidade", label: "Seus dados e conta", icon: ShieldCheck },
] as const;
const ADMIN = { href: "/admin", label: "Admin", icon: Shield } as const;

export function ProfileSettings({ isAdmin }: { isAdmin: boolean }) {
  return (
    <Sheet>
      <SheetTrigger
        aria-label="Configurações"
        className="flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <Settings className="size-[1.3125rem]" aria-hidden="true" />
      </SheetTrigger>
      <SheetContent title="Configurações">
        <ul className="space-y-1">
          {[...ITEMS, ...(isAdmin ? [ADMIN] : [])].map((item) => (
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
  );
}
