import type { ReactNode } from "react";

/** Titulo de uma pagina do admin e, quando ajuda a decidir, uma frase. */
export function AdminHeading({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <h1 className="text-2xl font-extrabold">{title}</h1>
      {children ? (
        <p className="max-w-prose text-muted-foreground">{children}</p>
      ) : null}
    </div>
  );
}
