"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useRef, useState } from "react";
import {
  AlertCircle,
  ImagePlus,
  Loader2,
} from "lucide-react";
import { upsertProfileAction } from "@/app/(club)/actions";
import { EyesAvatar } from "@/components/brand";
import { useToast } from "@/components/club/toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  PROFILE_NICHE_LABELS,
  PROFILE_NICHES,
  type ProfileNiche,
  type Segment,
} from "@/db/constants";
import type { ClientProfileView } from "@/lib/presentation";
import { uploadImageToR2 } from "./media-upload-helper";
import { SegmentPicker } from "./segment-picker";

const LINK_FIELDS = [
  { key: "instagramUrl", label: "Instagram", placeholder: "@seuusuario" },
  { key: "tiktokUrl", label: "TikTok", placeholder: "@seuusuario" },
  { key: "youtubeUrl", label: "YouTube", placeholder: "@seucanal" },
  {
    key: "linkedinUrl",
    label: "LinkedIn",
    placeholder: "linkedin.com/in/voce",
  },
  {
    key: "websiteUrl",
    label: "Site ou portfólio",
    placeholder: "seusite.com.br",
  },
] as const;

function linksOf(
  profile: ClientProfileView
): Record<(typeof LINK_FIELDS)[number]["key"], string> {
  return {
    instagramUrl: profile.instagramUrl ?? "",
    tiktokUrl: profile.tiktokUrl ?? "",
    youtubeUrl: profile.youtubeUrl ?? "",
    linkedinUrl: profile.linkedinUrl ?? "",
    websiteUrl: profile.websiteUrl ?? "",
  };
}

interface FormError {
  field?: string;
  text: string;
}

/** Campos que mostram o proprio erro; o resto aparece junto do botao. */
const FIELDS_WITH_ERROR: ReadonlySet<string> = new Set([
  "avatarMediaId",
  "displayName",
  "handle",
  "bio",
  ...LINK_FIELDS.map(({ key }) => key),
]);

function errorProps(error: FormError | null, field: string) {
  return error?.field === field
    ? {
        name: field,
        "aria-invalid": true,
        "aria-describedby": `profile-error-${field}`,
      }
    : { name: field };
}

function FieldError({
  error,
  field,
}: {
  error: FormError | null;
  field: string;
}) {
  return error?.field === field ? (
    <p
      id={`profile-error-${field}`}
      role="alert"
      className="text-sm font-semibold text-destructive"
    >
      {error.text}
    </p>
  ) : null;
}

export interface ProfileFormProps {
  initialProfile: ClientProfileView;
}

export function ProfileForm({
  initialProfile,
}: ProfileFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [displayName, setDisplayName] = useState(
    initialProfile.displayName
  );
  const [handle, setHandle] = useState(initialProfile.handle);
  const [bio, setBio] = useState(initialProfile.bio ?? "");
  const [niche, setNiche] = useState<ProfileNiche>(
    initialProfile.niche
  );
  const [segments, setSegments] = useState<Segment[]>(initialProfile.segments);
  const [avatarMediaId, setAvatarMediaId] = useState<string | null>(
    initialProfile.avatarMediaId
  );
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(
    initialProfile.avatarUrl
  );
  const [links, setLinks] = useState(() => linksOf(initialProfile));

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const showToast = useToast();
  const [error, setError] = useState<FormError | null>(null);

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setError(null);
    setIsUploading(true);
    try {
      const uploaded = await uploadImageToR2(file, "avatar");
      setAvatarMediaId(uploaded.mediaAssetId);
      setAvatarPreviewUrl(uploaded.previewUrl);
    } catch (cause) {
      setError({
        field: "avatarMediaId",
        text:
          cause instanceof Error
            ? cause.message
            : "Não deu para enviar a foto agora. Tente de novo.",
      });
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { elements } = event.currentTarget;
    setError(null);
    setIsSubmitting(true);

    try {
      const result = await upsertProfileAction({
        displayName,
        handle,
        bio: bio.trim() || null,
        niche,
        segments,
        avatarMediaId,
        ...links,
      });

      if (!result.ok || !result.data) {
        setError({
          field: result.field,
          text: result.error ?? "Não foi possível salvar seu perfil.",
        });
        const input = result.field ? elements.namedItem(result.field) : null;
        if (input instanceof HTMLElement) {
          input.focus();
        }
        return;
      }

      showToast("Perfil atualizado.", "happy");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar className="size-16">
          {avatarPreviewUrl ? (
            <AvatarImage src={avatarPreviewUrl} alt={displayName || "Avatar"} />
          ) : null}
          <AvatarFallback>
            <EyesAvatar seed={initialProfile.handle} />
          </AvatarFallback>
        </Avatar>
        <div className="space-y-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={handleAvatarChange}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploading ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus aria-hidden="true" />
            )}
            {avatarPreviewUrl ? "Trocar foto" : "Enviar foto"}
          </Button>
          <p className="text-sm text-muted-foreground">
            JPG, PNG, WebP ou GIF.
          </p>
          <FieldError error={error} field="avatarMediaId" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="profile-display-name">Nome</Label>
          <Input
            id="profile-display-name"
            {...errorProps(error, "displayName")}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            minLength={2}
            maxLength={60}
            required
          />
          <FieldError error={error} field="displayName" />
        </div>

        <div className="space-y-2">
          <Label htmlFor="profile-handle">Arroba</Label>
          <Input
            id="profile-handle"
            {...errorProps(error, "handle")}
            value={handle}
            onChange={(event) => setHandle(event.target.value)}
            minLength={3}
            maxLength={30}
            required
          />
          <FieldError error={error} field="handle" />
          <p className="text-sm text-muted-foreground">
            Pelo menos 3 caracteres: letras, números, hífen ou underline.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="profile-niche">Área</Label>
        <select
          id="profile-niche"
          value={niche}
          onChange={(event) => setNiche(event.target.value as ProfileNiche)}
          className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          {PROFILE_NICHES.map((slug) => (
            <option key={slug} value={slug}>
              {PROFILE_NICHE_LABELS[slug]}
            </option>
          ))}
        </select>
      </div>

      <SegmentPicker value={segments} onValueChange={setSegments} />

      <div className="space-y-2">
        <Label htmlFor="profile-bio">Bio</Label>
        <Textarea
          id="profile-bio"
          {...errorProps(error, "bio")}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          placeholder="Com o que você trabalha e que troca procura aqui"
          maxLength={500}
          rows={3}
        />
        <FieldError error={error} field="bio" />
      </div>

      <fieldset className="space-y-4">
        <legend className="text-lg font-extrabold">Links (opcional)</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {LINK_FIELDS.map(({ key, label, placeholder }) => (
            <div key={key} className="space-y-2">
              <Label htmlFor={`profile-${key}`}>{label}</Label>
              <Input
                id={`profile-${key}`}
                {...errorProps(error, key)}
                inputMode="url"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                placeholder={placeholder}
                maxLength={500}
                value={links[key]}
                onChange={(event) =>
                  setLinks((current) => ({
                    ...current,
                    [key]: event.target.value,
                  }))
                }
              />
              <FieldError error={error} field={key} />
            </div>
          ))}
        </div>
      </fieldset>

      {error && !FIELDS_WITH_ERROR.has(error.field ?? "") ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{error.text}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting || isUploading}>
          {isSubmitting ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          Salvar alterações
        </Button>
      </div>
    </form>
  );
}
