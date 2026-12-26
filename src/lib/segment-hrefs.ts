import { type Segment, SEGMENTS } from "@/db/constants";

/** Monta o endereco de uma lista sem filtro e com cada segmento. */
export function hrefsBySegment(
  hrefFor: (segment: Segment | undefined) => string
): Record<Segment | "all", string> {
  return Object.fromEntries([
    ["all", hrefFor(undefined)],
    ...SEGMENTS.map((segment) => [segment, hrefFor(segment)]),
  ]) as Record<Segment | "all", string>;
}
