import type { ReactNode } from "react";
import { EyeField } from "./eye-field";

/** Fim da pagina: a plateia inteira encara quem ainda nao entrou. */
export function FinalCall({
  text,
  children,
}: {
  text: string;
  children: ReactNode;
}) {
  return (
    <section className="relative flex min-h-[36rem] items-center justify-center overflow-hidden bg-brand-ink px-4 py-24 text-center text-white sm:min-h-[44rem]">
      <EyeField />
      <div data-eye-gap className="relative px-4 py-6 sm:px-10">
        <h2 className="mx-auto max-w-3xl text-[clamp(2.75rem,8vw,6rem)] leading-[0.95] font-extrabold tracking-[-0.015em] text-balance">
          A gente quer ver você aqui.
        </h2>
        <p className="mx-auto mt-5 mb-8 max-w-md text-lg text-balance">
          {text}
        </p>
        {children}
      </div>
    </section>
  );
}
