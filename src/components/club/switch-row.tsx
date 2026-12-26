import type { ReactNode } from "react";
import { Switch } from "@/components/ui/switch";

/** Chave com nome e, quando preciso, uma frase que explica o efeito. */
export function SwitchRow({
  id,
  label,
  hint,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex min-h-11 items-center gap-4">
      <div className="flex-1 text-sm">
        <label htmlFor={id} className="font-bold">
          {label}
        </label>
        {hint ? (
          <p id={`${id}-hint`} className="text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
      <Switch
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}
