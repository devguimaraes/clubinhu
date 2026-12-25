import type { Metadata } from "next";
import Link from "@/components/link";
import { Logo } from "@/components/brand";
import { LeaveForm } from "./leave-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sair da lista",
  robots: { index: false, follow: false },
};

export default async function LeaveWaitlistPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  const { id } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-10 px-4 py-10 text-center">
      <Link
        href="/"
        className="rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <Logo />
      </Link>
      <LeaveForm id={typeof id === "string" ? id : ""} />
    </main>
  );
}
