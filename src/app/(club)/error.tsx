"use client";

import { ErrorScreen } from "@/components/error-screen";

export default function ClubError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen retry={retry} draftsKept />;
}
