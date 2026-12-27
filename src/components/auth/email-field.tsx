import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function EmailField({
  id,
  value,
  onChange,
  autoFocus,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>E-mail</Label>
      <Input
        id={id}
        name="email"
        type="email"
        autoComplete="email"
        placeholder="voce@exemplo.com"
        className="h-12"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoFocus={autoFocus}
        required
      />
    </div>
  );
}
