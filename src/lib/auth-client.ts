"use client";

import type { BetterAuthClientPlugin } from "better-auth/client";
import { createAuthClient } from "better-auth/react";
import type { pendingSignUp } from "@/lib/pending-sign-up";

const pendingSignUpClient = {
  id: "pending-sign-up",
  $InferServerPlugin: {} as ReturnType<typeof pendingSignUp>,
} satisfies BetterAuthClientPlugin;

export const authClient = createAuthClient({ plugins: [pendingSignUpClient] });
