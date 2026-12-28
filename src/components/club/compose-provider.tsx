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
import { ProjectForm } from "./project-form";
import { useToast } from "./toast";

export type ComposeKind = "post" | "project";

/** Comeco pronto para quem nao sabe o que escrever; nunca apaga um rascunho. */
export interface PostStarter {
  topicSlug: string;
  text: string;
}

const ComposeContext = createContext<
  (kind: ComposeKind, starter?: PostStarter) => void
>(() => undefined);

/** Tempo do destaque de quem acabou de chegar na lista. */
const LANDING_MS = 2_600;

const PublishedContext = createContext<{
  publishedId: string | null;
  settle: () => void;
}>({ publishedId: null, settle: () => undefined });

/** Abre a folha de novo Post ou projeto a partir de qualquer tela do clube. */
export function useCompose(
  kind: ComposeKind = "post",
  starter?: PostStarter
): () => void {
  const openCompose = useContext(ComposeContext);
  return useCallback(
    () => openCompose(kind, starter),
    [openCompose, kind, starter]
  );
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
  // Separado do `open`: a folha ainda mostra o formulario enquanto desce.
  const [kind, setKind] = useState<ComposeKind>("post");
  const [starter, setStarter] = useState<PostStarter | undefined>();
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const openCompose = useCallback((next: ComposeKind, text?: PostStarter) => {
    setKind(next);
    setStarter(text);
    setOpen(true);
  }, []);
  const settle = useCallback(() => setPublishedId(null), []);
  const published = useMemo(
    () => ({ publishedId, settle }),
    [publishedId, settle]
  );

  function handlePublished(id: string, message: string) {
    setOpen(false);
    setPublishedId(id);
    showToast(message);
    router.refresh();
  }

  return (
    <ComposeContext.Provider value={openCompose}>
      <PublishedContext.Provider value={published}>
        {children}
      </PublishedContext.Provider>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          title={kind === "project" ? "Novo projeto" : "Novo post"}
          className="sm:max-w-xl"
        >
          {kind === "project" ? (
            <ProjectForm
              onSaved={(postId) => {
                // Sem filtros: o projeto novo e o primeiro da lista.
                router.push("/vitrine");
                handlePublished(postId, "Projeto publicado.");
              }}
            />
          ) : (
            <PostComposer
              topics={topics}
              defaultTopicSlug={
                starter?.topicSlug ??
                (pathname === "/feed"
                  ? (searchParams.get("topico") ?? undefined)
                  : undefined)
              }
              starterText={starter?.text}
              onPublished={(postId) => {
                if (pathname !== "/feed") {
                  router.push("/feed");
                }
                handlePublished(postId, "Publicado. Agora é com eles.");
              }}
            />
          )}
        </SheetContent>
      </Sheet>
    </ComposeContext.Provider>
  );
}
