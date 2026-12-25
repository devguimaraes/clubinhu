import { Visual } from "./visual";

/** Faixa com as frases do oficio, que andam com a rolagem. */
export function JobStrip() {
  return (
    <div className="bg-brand-ink py-9 text-white sm:py-12">
      <Visual
        name="strip"
        className="min-h-[calc(2.5*clamp(1.875rem,5vw,4rem)+0.75rem)] sm:min-h-[calc(2.5*clamp(1.875rem,5vw,4rem)+1.25rem)]"
      />
    </div>
  );
}
