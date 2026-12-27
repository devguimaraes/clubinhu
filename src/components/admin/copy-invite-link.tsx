"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/club/toast";
import { Button } from "@/components/ui/button";

export function CopyInviteLink({
  code,
  variant = "secondary",
}: {
  code: string;
  variant?: "default" | "secondary";
}) {
  const showToast = useToast();
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = `${window.location.origin}/convite/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(`Não deu para copiar. O link é ${url}`, "tired");
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      className="h-11"
      onClick={() => void copy()}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copied ? "Copiado" : "Copiar link"}
    </Button>
  );
}
