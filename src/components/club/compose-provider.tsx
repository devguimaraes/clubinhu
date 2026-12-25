"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { type ComposerTopicOption, PostComposer } from "./post-composer";
import { useToast } from "./toast";

const ComposeContext = createContext<() => void>(() => undefined);

/** Abre a folha de novo Post a partir de qualquer tela do clube. */
export function useCompose(): () => void {
  return useContext(ComposeContext);
}

export function ComposeProvider({
  topics,
  children,
}: {
  topics: readonly ComposerTopicOption[];
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const showToast = useToast();
  const [open, setOpen] = useState(false);
  const openCompose = useMemo(() => () => setOpen(true), []);

  return (
    <ComposeContext.Provider value={openCompose}>
      {children}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title="Novo post" className="sm:max-w-xl">
          <PostComposer
            topics={topics}
            defaultTopicSlug={
              pathname === "/feed"
                ? (searchParams.get("topico") ?? undefined)
                : undefined
            }
            onPublished={() => {
              setOpen(false);
              showToast("Publicado. Agora é com eles.");
              if (pathname !== "/feed") {
                router.push("/feed");
              }
              router.refresh();
            }}
          />
        </SheetContent>
      </Sheet>
    </ComposeContext.Provider>
  );
}
