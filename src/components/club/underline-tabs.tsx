import Link from "@/components/link";
import { TabLabel } from "@/components/link-pending";

export function UnderlineTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: readonly { href: string; label: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="glide glide-line relative flex gap-5 border-b">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          scroll={false}
          aria-current={tab.active ? "page" : undefined}
          className="relative flex h-11 items-center font-medium text-muted-foreground outline-none after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:scale-x-0 after:rounded-t-full after:bg-primary after:transition-transform after:duration-300 after:ease-spring hover:text-foreground focus-visible:underline aria-[current]:font-bold aria-[current]:text-foreground aria-[current]:after:scale-x-100 motion-reduce:after:transition-none"
        >
          <TabLabel>{tab.label}</TabLabel>
        </Link>
      ))}
    </nav>
  );
}
