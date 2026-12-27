export const CONTENT_ID = "conteudo";

/** Primeiro item do Tab: pula o menu inteiro. So aparece no foco. */
export function SkipLink() {
  return (
    <a
      href={`#${CONTENT_ID}`}
      className="sr-only z-50 rounded-lg bg-foreground text-sm font-semibold text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:px-4 focus:py-3 focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      Ir para o conteúdo
    </a>
  );
}
