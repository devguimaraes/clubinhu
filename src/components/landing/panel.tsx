import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Panel({
  title,
  text,
  className,
  children,
}: {
  title: string;
  text: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    // `clip`, e nao `hidden`: `hidden` viraria a rolagem de referencia das
    // animacoes la de dentro.
    <article
      className={cn(
        "scroll-settle flex flex-col overflow-clip rounded-[1.75rem] bg-brand-paper px-6 pt-8 text-brand-ink sm:px-10 sm:pt-10",
        className
      )}
    >
      <PanelTitle title={title} text={text} />
      <div className="flex flex-1 flex-col justify-end pt-7 pb-8 sm:pb-10">
        {children}
      </div>
    </article>
  );
}

export function PanelTitle({ title, text }: { title: string; text: string }) {
  return (
    <>
      <h3 className="text-[clamp(1.75rem,2.9vw,2.5rem)] leading-[1.05] font-extrabold text-balance">
        {title}
      </h3>
      <p className="mt-2.5 text-[1.0625rem] text-balance">{text}</p>
    </>
  );
}
