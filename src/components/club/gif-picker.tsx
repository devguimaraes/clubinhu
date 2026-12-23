"use client";

import Image from "next/image";
import { type FormEvent, useState } from "react";
import { AlertCircle, Loader2, Search, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SelectedGiphyGif } from "./media-upload-helper";

export interface GifPickerProps {
  onSelect: (gif: SelectedGiphyGif) => void;
  onClose: () => void;
}

interface GifSearchApiResponse {
  items?: SelectedGiphyGif[];
  message?: string;
}

export function GifPicker({ onSelect, onClose }: GifPickerProps) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<SelectedGiphyGif[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);
    setHasSearched(true);

    try {
      const response = await fetch(
        `/api/gifs/search?q=${encodeURIComponent(trimmed)}&limit=9`
      );
      const payload = (await response
        .json()
        .catch(() => ({}))) as GifSearchApiResponse;

      if (!response.ok) {
        setItems([]);
        setErrorMessage(
          payload.message ?? "Busca de GIFs indisponível no momento."
        );
        return;
      }

      setItems(Array.isArray(payload.items) ? payload.items : []);
    } catch {
      setItems([]);
      setErrorMessage("Falha de conexão ao buscar GIFs.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium">Buscar GIF no GIPHY</span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-6"
          onClick={onClose}
          aria-label="Fechar busca de GIF"
        >
          <X className="size-3.5" aria-hidden="true" />
        </Button>
      </div>

      <form onSubmit={handleSearch} className="flex items-center gap-2">
        <Input
          type="search"
          placeholder="Ex.: comemorando, café, ideia..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          maxLength={80}
          className="h-8 text-sm"
        />
        <Button type="submit" size="sm" disabled={isLoading || !query.trim()}>
          {isLoading ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Search aria-hidden="true" />
          )}
          Buscar
        </Button>
      </form>

      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {items.length > 0 ? (
        <div className="grid grid-cols-3 gap-2">
          {items.map((gif) => (
            <button
              key={gif.id}
              type="button"
              onClick={() => onSelect(gif)}
              className="group relative aspect-square overflow-hidden rounded-md border bg-muted outline-none transition hover:border-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              title={gif.title || "Selecionar GIF"}
            >
              <Image
                src={gif.previewUrl}
                alt={gif.title || "GIF"}
                fill
                unoptimized
                sizes="160px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : hasSearched && !isLoading && !errorMessage ? (
        <p className="py-2 text-center text-xs text-muted-foreground">
          Nenhum GIF encontrado para essa busca.
        </p>
      ) : null}

      <p className="text-right font-mono text-[10px] text-muted-foreground">
        Powered by GIPHY
      </p>
    </div>
  );
}
