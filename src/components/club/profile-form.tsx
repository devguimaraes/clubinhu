"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
} from "lucide-react";
import { upsertProfileAction } from "@/app/(club)/actions";
import { EyesAvatar } from "@/components/brand";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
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
  const [instagramUrl, setInstagramUrl] = useState(
    initialProfile.instagramUrl ?? ""
  );
  const [tiktokUrl, setTiktokUrl] = useState(initialProfile.tiktokUrl ?? "");
  const [youtubeUrl, setYoutubeUrl] = useState(
    initialProfile.youtubeUrl ?? ""
  );
  const [linkedinUrl, setLinkedinUrl] = useState(
    initialProfile.linkedinUrl ?? ""
  );
  const [websiteUrl, setWebsiteUrl] = useState(
    initialProfile.websiteUrl ?? ""
  );

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setErrorMessage(null);
    setIsUploading(true);
    try {
      const uploaded = await uploadImageToR2(file, "avatar");
      setAvatarMediaId(uploaded.mediaAssetId);
      setAvatarPreviewUrl(uploaded.previewUrl);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar o avatar agora."
      );
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSavedMessage(null);
    setIsSubmitting(true);

    try {
      const result = await upsertProfileAction({
        displayName,
        handle,
        bio: bio.trim() || null,
        niche,
        segments,
        avatarMediaId,
        instagramUrl: instagramUrl.trim() || null,
        tiktokUrl: tiktokUrl.trim() || null,
        youtubeUrl: youtubeUrl.trim() || null,
        linkedinUrl: linkedinUrl.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
      });

      if (!result.ok || !result.data) {
        setErrorMessage(
          result.error ?? "Não foi possível salvar seu perfil."
        );
        return;
      }

      setSavedMessage("Perfil atualizado.");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {savedMessage ? (
        <Alert variant="muted">
          <CheckCircle2 aria-hidden="true" />
          <AlertDescription>{savedMessage}</AlertDescription>
        </Alert>
      ) : null}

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
            Enviar foto
          </Button>
          <p className="text-xs text-muted-foreground">
            JPG, PNG, WebP ou GIF, até 2 MB.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="profile-display-name">Nome</Label>
          <Input
            id="profile-display-name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            minLength={2}
            maxLength={60}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="profile-handle">Arroba</Label>
          <Input
            id="profile-handle"
            value={handle}
            onChange={(event) => setHandle(event.target.value)}
            minLength={3}
            maxLength={30}
            required
          />
          <p className="text-sm text-muted-foreground">
            Letras, números, hífen ou underline.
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
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          placeholder="Com o que você trabalha e que troca procura aqui"
          maxLength={500}
          rows={3}
        />
      </div>

      <Separator />

      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-medium">Links (opcional)</h3>
          <p className="text-xs text-muted-foreground">
            Cole o endereço completo, com https://.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="profile-instagram">Instagram</Label>
            <Input
              id="profile-instagram"
              type="url"
              placeholder="https://instagram.com/seuusuario"
              value={instagramUrl}
              onChange={(event) => setInstagramUrl(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-tiktok">TikTok</Label>
            <Input
              id="profile-tiktok"
              type="url"
              placeholder="https://tiktok.com/@seuusuario"
              value={tiktokUrl}
              onChange={(event) => setTiktokUrl(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-youtube">YouTube</Label>
            <Input
              id="profile-youtube"
              type="url"
              placeholder="https://youtube.com/@seucanal"
              value={youtubeUrl}
              onChange={(event) => setYoutubeUrl(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-linkedin">LinkedIn</Label>
            <Input
              id="profile-linkedin"
              type="url"
              placeholder="https://linkedin.com/in/seuusuario"
              value={linkedinUrl}
              onChange={(event) => setLinkedinUrl(event.target.value)}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="profile-website">Site ou portfólio</Label>
            <Input
              id="profile-website"
              type="url"
              placeholder="https://seusite.com.br"
              value={websiteUrl}
              onChange={(event) => setWebsiteUrl(event.target.value)}
            />
          </div>
        </div>
      </div>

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
