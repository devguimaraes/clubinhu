import Link from "@/components/link";
import { Logo } from "@/components/brand";

export function SiteBrand({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="block w-fit shrink-0 rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <Logo className="w-32" />
    </Link>
  );
}
