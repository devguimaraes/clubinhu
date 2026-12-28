import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { cache } from "react";
import { createDb, type Database } from "@/db";
import { createAuth, type Auth } from "@/lib/auth";
import {
  type AccessMode,
  type EnvSource,
  getAccessMode,
  getContactEmail,
  getPublicEnv,
} from "@/lib/env";
import {
  type EmailMessage,
  type EmailSender,
  type EmailSendResult,
  ResendAdapter,
} from "@/lib/seams/email-sender";
import {
  type InspectedMediaObject,
  type MediaStorage,
  type PresignedGetInput,
  type PresignedGetResult,
  type PresignedPutInput,
  type PresignedPutResult,
  R2StorageAdapter,
} from "@/lib/seams/media-storage";
import {
  type AuthSessionContext,
  IdentityError,
  assertAdmin,
  assertMember,
  getProfileByUserId,
  type PublicProfile,
  requireUser,
} from "@/modules/identity";
import { MediaError } from "@/modules/media";

export interface RuntimeContext {
  db: Database;
  mediaStorage: MediaStorage;
  emailSender: EmailSender;
  auth: Auth;
  accessMode: AccessMode;
  env: EnvSource;
  giphyApiKey: string | null;
  adminAlertEmail: string | null;
  signInMethods: SignInMethods;
  /** Falso enquanto o remetente for o de teste: nada de prometer e-mail. */
  canEmailMembers: boolean;
}

class UnconfiguredPresignStorage implements MediaStorage {
  private readonly bucket?: R2Bucket;

  constructor(bucket?: R2Bucket) {
    this.bucket = bucket;
  }

  async createPresignedPut(
    _input: PresignedPutInput
  ): Promise<PresignedPutResult> {
    void _input;
    throw new MediaError(
      "UPSTREAM_ERROR",
      503,
      "Upload de mídia temporariamente indisponível."
    );
  }

  async createPresignedGet(
    _input: PresignedGetInput
  ): Promise<PresignedGetResult> {
    void _input;
    throw new MediaError(
      "UPSTREAM_ERROR",
      503,
      "Leitura de mídia temporariamente indisponível."
    );
  }

  async deleteObject(storageKey: string): Promise<void> {
    if (!this.bucket) {
      throw new MediaError(
        "UPSTREAM_ERROR",
        503,
        "Armazenamento de mídia não configurado."
      );
    }
    await this.bucket.delete(storageKey);
  }

  async inspectObject(
    storageKey: string,
    headerBytes = 16
  ): Promise<InspectedMediaObject | null> {
    if (!this.bucket) {
      return null;
    }
    const clampedLength = Math.max(1, Math.min(Math.floor(headerBytes), 64));
    const obj = await this.bucket.get(storageKey, {
      range: { offset: 0, length: clampedLength },
    });
    if (!obj) {
      return null;
    }
    const buffer = await obj.arrayBuffer();
    return {
      size: obj.size,
      contentType: obj.httpMetadata?.contentType ?? null,
      header: new Uint8Array(buffer.slice(0, clampedLength)),
    };
  }
}

class UnconfiguredEmailSender implements EmailSender {
  private readonly isProduction: boolean;

  constructor(isProduction: boolean) {
    this.isProduction = isProduction;
  }

  async send(message: EmailMessage): Promise<EmailSendResult> {
    if (this.isProduction) {
      throw new Error("Email sender is not configured in production");
    }
    // Em dev local sem Resend, nao registra destinatarios, HTML, links ou tokens.
    console.info(
      JSON.stringify({
        event: "email_sender_unconfigured_local",
        subjectLength: message.subject.length,
        recipientCount: Array.isArray(message.to) ? message.to.length : 1,
      })
    );
    return { id: "local_unconfigured" };
  }

  async sendBatch(messages: readonly EmailMessage[]): Promise<void> {
    for (const message of messages) {
      await this.send(message);
    }
  }
}

function readOptionalString(
  source: ReadonlyMap<string, unknown>,
  key: string
): string | undefined {
  const cfValue = source.get(key);
  if (typeof cfValue === "string") {
    const trimmed = cfValue.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  const procValue = process.env[key];
  if (typeof procValue === "string") {
    const trimmed = procValue.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
}

function collectEnvSource(rawEnv: ReadonlyMap<string, unknown>): EnvSource {
  const keys = [
    "ACCESS_MODE",
    "NEXT_PUBLIC_APP_URL",
    "BETTER_AUTH_SECRET",
    "BETTER_AUTH_URL",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "RESEND_API_KEY",
    "EMAIL_FROM",
    "ADMIN_ALERT_EMAIL",
    "CONTACT_EMAIL",
    "GIPHY_API_KEY",
    "R2_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET_NAME",
  ] as const;

  const result: EnvSource = {};
  for (const key of keys) {
    result[key] = readOptionalString(rawEnv, key);
  }
  return result;
}

function buildMediaStorage(
  env: EnvSource,
  bucket: R2Bucket | undefined
): MediaStorage {
  const accountId = env.R2_ACCOUNT_ID;
  const accessKeyId = env.R2_ACCESS_KEY_ID;
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY;
  const bucketName = env.R2_BUCKET_NAME;

  if (accountId && accessKeyId && secretAccessKey && bucketName) {
    return new R2StorageAdapter({
      accountId,
      accessKeyId,
      secretAccessKey,
      bucketName,
      bucket,
    });
  }

  return new UnconfiguredPresignStorage(bucket);
}

function buildEmailSender(env: EnvSource): EmailSender {
  const apiKey = env.RESEND_API_KEY;
  const from = env.EMAIL_FROM;

  if (apiKey && from) {
    return new ResendAdapter({ apiKey, from });
  }

  return new UnconfiguredEmailSender(process.env.NODE_ENV === "production");
}

/** O remetente de teste do Resend so entrega no endereco do dono da conta. */
function canEmailAnyone(env: EnvSource): boolean {
  return Boolean(
    env.RESEND_API_KEY && env.EMAIL_FROM && !/@resend\.dev\b/i.test(env.EMAIL_FROM)
  );
}

function hasGoogleKeys(env: EnvSource): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function isD1Binding(value: unknown): value is D1Database {
  return (
    typeof value === "object" &&
    value !== null &&
    "prepare" in value &&
    typeof value.prepare === "function" &&
    "batch" in value &&
    typeof value.batch === "function"
  );
}

function isR2Binding(value: unknown): value is R2Bucket {
  return (
    typeof value === "object" &&
    value !== null &&
    "get" in value &&
    typeof value.get === "function" &&
    "delete" in value &&
    typeof value.delete === "function"
  );
}

function toEnvMap(env: unknown): Map<string, unknown> {
  if (!env || typeof env !== "object") {
    return new Map();
  }
  return new Map(Object.entries(env));
}

async function readCloudflareEnvMap(): Promise<Map<string, unknown>> {
  const { env } = await getCloudflareContext({ async: true });
  return toEnvMap(env);
}

// Leitura leve para rotas publicas que precisam apenas de ACCESS_MODE dinamico do Worker.
export async function getRuntimeAccessMode(): Promise<AccessMode> {
  try {
    const rawEnv = await readCloudflareEnvMap();
    const env = collectEnvSource(rawEnv);
    return getAccessMode(env);
  } catch {
    return getAccessMode(process.env);
  }
}

/** Origem publica do site, para canonical, sitemap e imagem de compartilhamento. */
export async function getRuntimeSiteOrigin(): Promise<string> {
  let env: EnvSource = process.env;
  try {
    env = collectEnvSource(await readCloudflareEnvMap());
  } catch {
    // Sem bindings do Cloudflare, como em next dev.
  }
  const raw = env.NEXT_PUBLIC_APP_URL ?? env.BETTER_AUTH_URL;
  return raw && URL.canParse(raw)
    ? new URL(raw).origin
    : "http://localhost:3000";
}

/** E-mail publico da equipe. Sem ele, os links de contato nao aparecem. */
export async function getRuntimeContactEmail(): Promise<string | undefined> {
  try {
    return getContactEmail(collectEnvSource(await readCloudflareEnvMap()));
  } catch {
    return getContactEmail(process.env);
  }
}

export interface SignInMethods {
  google: boolean;
  /** Conta por e-mail so faz sentido se a confirmacao chega; sem Google, e a unica porta. */
  email: boolean;
}

function readSignInMethods(env: EnvSource): SignInMethods {
  const google = hasGoogleKeys(env);
  return { google, email: !google || canEmailAnyone(env) };
}

export async function getRuntimeSignInMethods(): Promise<SignInMethods> {
  try {
    return readSignInMethods(collectEnvSource(await readCloudflareEnvMap()));
  } catch {
    return readSignInMethods(process.env);
  }
}

// Factory por request (zero singleton global em Cloudflare Workers).
// `cache` do React so vale dentro de um render: layout e pagina dividem o mesmo.
export const getRuntimeContext = cache(async (): Promise<RuntimeContext> => {
  const { env: bindings, ctx } = await getCloudflareContext({ async: true });
  const rawEnv = toEnvMap(bindings);
  const env = collectEnvSource(rawEnv);

  const rawDb = rawEnv.get("DB");
  if (!isD1Binding(rawDb)) {
    throw new Error("Cloudflare D1 binding DB is not available");
  }

  const rawBucket = rawEnv.get("MEDIA_BUCKET");
  const bucket = isR2Binding(rawBucket) ? rawBucket : undefined;

  const db = createDb(rawDb);
  const mediaStorage = buildMediaStorage(env, bucket);
  const emailSender = buildEmailSender(env);
  const auth = createAuth({
    db,
    env,
    emailSender,
    runInBackground: (task) => ctx.waitUntil(task),
  });
  const publicEnv = getPublicEnv(env);

  return {
    db,
    mediaStorage,
    emailSender,
    auth,
    accessMode: publicEnv.ACCESS_MODE,
    env,
    giphyApiKey: env.GIPHY_API_KEY ?? null,
    adminAlertEmail: env.ADMIN_ALERT_EMAIL ?? null,
    signInMethods: readSignInMethods(env),
    canEmailMembers: canEmailAnyone(env),
  };
});

const loadSession = cache(
  async (runtime: RuntimeContext): Promise<AuthSessionContext> =>
    requireUser({
      auth: runtime.auth,
      db: runtime.db,
      headers: await headers(),
    })
);

export async function getServerSessionContext(options?: {
  runtime?: RuntimeContext;
}): Promise<AuthSessionContext> {
  return loadSession(options?.runtime ?? (await getRuntimeContext()));
}

export async function getOptionalServerSession(options?: {
  runtime?: RuntimeContext;
}): Promise<AuthSessionContext | null> {
  try {
    return await getServerSessionContext(options);
  } catch (error) {
    if (error instanceof IdentityError && error.code === "UNAUTHENTICATED") {
      return null;
    }
    throw error;
  }
}

export async function requireServerMember(options?: {
  runtime?: RuntimeContext;
}): Promise<AuthSessionContext> {
  return assertMember(await getServerSessionContext(options));
}

/** Quem ja fez a carteirinha: sem ela, ninguem publica nem aparece para os outros. */
export async function requireServerCardholder(options?: {
  runtime?: RuntimeContext;
}): Promise<AuthSessionContext & { profile: PublicProfile }> {
  const runtime = options?.runtime ?? (await getRuntimeContext());
  const session = await requireServerMember({ runtime });
  const profile = await getProfileByUserId(runtime.db, session.user.id);
  if (!profile) {
    throw new IdentityError(
      "PROFILE_REQUIRED",
      403,
      "Faça a sua carteirinha antes."
    );
  }
  return { ...session, profile };
}

export async function requireServerAdmin(options?: {
  runtime?: RuntimeContext;
}): Promise<AuthSessionContext> {
  return assertAdmin(await getServerSessionContext(options));
}
