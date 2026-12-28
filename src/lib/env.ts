import { z } from "zod";

const httpUrlSchema = z.url({ protocol: /^https?$/ });

export const accessModeSchema = z
  .enum(["invite_only", "open"])
  .default("invite_only");

export type AccessMode = z.infer<typeof accessModeSchema>;

export const publicEnvSchema = z.object({
  ACCESS_MODE: accessModeSchema,
  NEXT_PUBLIC_APP_URL: httpUrlSchema.optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export const authEnvSchema = z
  .object({
    BETTER_AUTH_SECRET: z.string().trim().min(32),
    BETTER_AUTH_URL: httpUrlSchema,
    GOOGLE_CLIENT_ID: z.string().trim().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().trim().min(1).optional(),
  })
  .refine(
    (data) =>
      Boolean(data.GOOGLE_CLIENT_ID) === Boolean(data.GOOGLE_CLIENT_SECRET),
    {
      message:
        "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be provided together",
      path: ["GOOGLE_CLIENT_ID"],
    }
  );

export type AuthEnv = z.infer<typeof authEnvSchema>;

export const emailEnvSchema = z.object({
  RESEND_API_KEY: z.string().trim().min(1),
  EMAIL_FROM: z.string().trim().min(3),
  ADMIN_ALERT_EMAIL: z.email(),
});

export type EmailEnv = z.infer<typeof emailEnvSchema>;

export const giphyEnvSchema = z.object({
  GIPHY_API_KEY: z.string().trim().min(1),
});

export type GiphyEnv = z.infer<typeof giphyEnvSchema>;

export const r2EnvSchema = z.object({
  R2_ACCOUNT_ID: z.string().trim().min(1),
  R2_ACCESS_KEY_ID: z.string().trim().min(1),
  R2_SECRET_ACCESS_KEY: z.string().trim().min(1),
  R2_BUCKET_NAME: z.string().trim().min(3),
});

export type R2Env = z.infer<typeof r2EnvSchema>;

export type EnvSource = Record<string, string | undefined>;

export function getPublicEnv(source: EnvSource = process.env): PublicEnv {
  return publicEnvSchema.parse({
    ACCESS_MODE: source.ACCESS_MODE,
    NEXT_PUBLIC_APP_URL:
      source.NEXT_PUBLIC_APP_URL === ""
        ? undefined
        : source.NEXT_PUBLIC_APP_URL,
  });
}

export function getAccessMode(source: EnvSource = process.env): AccessMode {
  return accessModeSchema.parse(source.ACCESS_MODE);
}

/** Um endereco errado aqui some com o link, e nao derruba a pagina. */
export function getContactEmail(
  source: EnvSource = process.env
): string | undefined {
  return z.email().safeParse(source.CONTACT_EMAIL?.trim()).data;
}

export function getAuthEnv(source: EnvSource = process.env): AuthEnv {
  return authEnvSchema.parse({
    BETTER_AUTH_SECRET: source.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: source.BETTER_AUTH_URL,
    GOOGLE_CLIENT_ID:
      source.GOOGLE_CLIENT_ID === "" ? undefined : source.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET:
      source.GOOGLE_CLIENT_SECRET === ""
        ? undefined
        : source.GOOGLE_CLIENT_SECRET,
  });
}

export function getEmailEnv(source: EnvSource = process.env): EmailEnv {
  return emailEnvSchema.parse({
    RESEND_API_KEY: source.RESEND_API_KEY,
    EMAIL_FROM: source.EMAIL_FROM,
    ADMIN_ALERT_EMAIL: source.ADMIN_ALERT_EMAIL,
  });
}

export function getGiphyEnv(source: EnvSource = process.env): GiphyEnv {
  return giphyEnvSchema.parse({
    GIPHY_API_KEY: source.GIPHY_API_KEY,
  });
}

export function getR2Env(source: EnvSource = process.env): R2Env {
  return r2EnvSchema.parse({
    R2_ACCOUNT_ID: source.R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID: source.R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY: source.R2_SECRET_ACCESS_KEY,
    R2_BUCKET_NAME: source.R2_BUCKET_NAME,
  });
}
