export type SearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

/** Primeiro valor do parametro, sem espacos em volta. */
export function readParam(raw: string | string[] | undefined): string {
  return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
}

/** Pagina da URL, a partir de 1. */
export function readPage(raw: string | string[] | undefined): number {
  const page = Number(readParam(raw));
  return Number.isSafeInteger(page) && page > 0 && page <= 10_000 ? page : 1;
}
