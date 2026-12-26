import Link from "@/components/link";
import { TabLabel } from "@/components/link-pending";

/** Ordem de uma lista, guardada no endereco. */
export function SortTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: readonly { href: string; label: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="glide flex gap-4 text-sm">
      {tabs.map((tab) => (
        <Link
          key={tab.label}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className="flex min-h-11 items-center rounded-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring aria-[current]:font-bold aria-[current]:text-foreground has-[[data-pending]]:font-bold has-[[data-pending]]:text-foreground"
        >
          <TabLabel>{tab.label}</TabLabel>
        </Link>
      ))}
    </nav>
  );
}
