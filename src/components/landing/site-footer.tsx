import { Logo } from "@/components/brand";
import { SiteLinks } from "@/components/site-links";
import { cn } from "@/lib/utils";
import { LANDING_WRAP } from "./styles";

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-brand-ink text-white">
      <div
        className={cn(
          LANDING_WRAP,
          "flex flex-col gap-4 py-8 sm:flex-row sm:items-center sm:justify-between"
        )}
      >
        <Logo className="w-36" />
        <SiteLinks className="font-semibold" />
      </div>
    </footer>
  );
}
