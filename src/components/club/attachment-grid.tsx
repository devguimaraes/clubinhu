import Image from "next/image";
import { X } from "lucide-react";
import type { ComposerAttachment } from "./media-upload-helper";

export function AttachmentGrid({
  attachments,
  onRemove,
}: {
  attachments: readonly ComposerAttachment[];
  onRemove: (index: number) => void;
}) {
  if (attachments.length === 0) {
    return null;
  }
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {attachments.map((item, index) => (
        <div
          key={`${index}-${item.previewUrl}`}
          className="pop-in relative aspect-video overflow-hidden rounded-md border bg-muted"
        >
          <Image
            src={item.previewUrl}
            alt={item.label}
            fill
            unoptimized
            sizes="200px"
            className="object-cover"
          />
          <button
            type="button"
            onClick={() => onRemove(index)}
            aria-label="Remover anexo"
            className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition hover:bg-background"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
