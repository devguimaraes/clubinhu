import type { ReactNode } from "react";
import { type EyeMood, Mascot } from "@/components/brand";

export function EmptyState({
  title,
  text,
  mascot = "prazo",
  item,
  mood,
  level = 2,
  children,
}: {
  title: string;
  text?: ReactNode;
  mascot?: "pauta" | "prazo" | "pitaco";
  item?: "coffee" | "envelope" | "microphone";
  mood?: EyeMood;
  /** Use 1 quando a pagina nao tem outro titulo. */
  level?: 1 | 2;
  children?: ReactNode;
}) {
  const Title = level === 1 ? "h1" : "h2";
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      <Mascot
        name={mascot}
        item={item}
        mood={mood}
        className="w-44"
        decorative
      />
      <Title className="mt-3 text-[1.75rem] leading-tight font-extrabold text-balance">
        {title}
      </Title>
      {text ? (
        <p className="max-w-sm text-muted-foreground">{text}</p>
      ) : null}
      {children ? <div className="mt-2">{children}</div> : null}
    </div>
  );
}
