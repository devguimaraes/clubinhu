"use client";

import { useLinkStatus } from "@/components/link";

/**
 * Dentro de um `Link`: marca o toque na hora, antes de a pagina chegar. Sem
 * prefetch, a navegacao espera o Worker, e quem tocou precisa ver que pegou.
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <span data-pending="" hidden /> : null;
}

/** Texto de aba. Guarda a largura do negrito para a fila nao andar ao trocar. */
export function TabLabel({ children }: { children: string }) {
  return (
    <>
      <span className="tab-label" data-label={children}>
        {children}
      </span>
      <LinkPending />
    </>
  );
}
