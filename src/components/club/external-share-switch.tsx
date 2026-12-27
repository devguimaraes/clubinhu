import { SwitchRow } from "@/components/club/switch-row";

/** A escolha que mais expoe quem escreve: diz quem passa a ler. */
export function ExternalShareSwitch({
  id,
  checked,
  onCheckedChange,
}: {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <SwitchRow
      id={id}
      label="Deixar compartilhar fora"
      hint="Qualquer pessoa com o link lê o texto, o seu nome e a sua área. Outros membros podem levar para as redes."
      checked={checked}
      onCheckedChange={onCheckedChange}
    />
  );
}
