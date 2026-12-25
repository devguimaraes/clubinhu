/** Primeira sugestao de arroba a partir do nome. */
export function suggestHandle(name: string): string {
  return name
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 30);
}
