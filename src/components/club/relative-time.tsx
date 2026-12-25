import { formatFullDateTime, formatRelativeTime } from "@/lib/relative-time";

export function RelativeTime({ iso }: { iso: string }) {
  // O servidor e o navegador podem calcular minutos diferentes.
  return (
    <time dateTime={iso} title={formatFullDateTime(iso)} suppressHydrationWarning>
      {formatRelativeTime(iso)}
    </time>
  );
}
