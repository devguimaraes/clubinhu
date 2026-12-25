"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { type ComposerTopicOption, PostComposer } from "./post-composer";
import { useToast } from "./toast";

const ComposeContext = createContext<() => void>(() => undefined);

/** Tempo do destaque de quem acabou de chegar na lista. */
const LANDING_MS = 2_600;

const PublishedContext = createContext<{
  publishedId: string | null;
  settle: () => void;
}>({ publishedId: null, settle: () => undefined });

/** Abre a folha de novo Post a partir de qualquer tela do clube. */
export function useCompose(): () => void {
  return useContext(ComposeContext);
}

/** Verdadeiro so no Post que acabou de sair, e so na chegada dele. */
export function useJustPublished(postId: string): boolean {
  const { publishedId, settle } = useContext(PublishedContext);
  const isLanding = publishedId === postId;

  useEffect(() => {
    if (isLanding) {
      // Sem limpar ao sair da tela: voltar ao feed nao repete a chegada.
      window.setTimeout(settle, LANDING_MS);
    }
  }, [isLanding, settle]);

  return isLanding;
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
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const openCompose = useCallback(() => setOpen(true), []);
  const settle = useCallback(() => setPublishedId(null), []);
  const published = useMemo(
    () => ({ publishedId, settle }),
    [publishedId, settle]
  );

  return (
    <ComposeContext.Provider value={openCompose}>
      <PublishedContext.Provider value={published}>
        {children}
      </PublishedContext.Provider>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title="Novo post" className="sm:max-w-xl">
          <PostComposer
            topics={topics}
            defaultTopicSlug={
              pathname === "/feed"
                ? (searchParams.get("topico") ?? undefined)
                : undefined
            }
            onPublished={(postId) => {
              setOpen(false);
              setPublishedId(postId);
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
