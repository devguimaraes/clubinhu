"use client";

import { ErrorScreen } from "@/components/error-screen";

export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col">
      <ErrorScreen retry={retry} />
    </main>
  );
}
