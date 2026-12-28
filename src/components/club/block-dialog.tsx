import { ConfirmDialog, type ConfirmDialogProps } from "./confirm-dialog";

/** A mesma pergunta na conversa e no perfil. */
export function BlockDialog({
  name,
  ...props
}: { name: string } & Pick<
  ConfirmDialogProps,
  "open" | "onOpenChange" | "onConfirm" | "returnFocusRef"
>) {
  return (
    <ConfirmDialog
      title={`Bloquear ${name}?`}
      description="Vocês param de trocar mensagens e, se forem dupla de metas, a dupla termina. Os posts continuam aparecendo para os dois lados."
      confirmLabel="Bloquear"
      {...props}
    />
  );
}
