"use client";

import Image from "next/image";
import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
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

const SEARCH_DEBOUNCE_MS = 350;

export function GifPicker({ onSelect, onClose }: GifPickerProps) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<SelectedGiphyGif[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const runSearch = useCallback(async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      abortRef.current?.abort();
      setItems([]);
      setHasSearched(false);
      setErrorMessage(null);
      setIsLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setErrorMessage(null);
    setIsLoading(true);
    setHasSearched(true);

    try {
      const response = await fetch(
        `/api/gifs/search?q=${encodeURIComponent(trimmed)}&limit=9`,
        { signal: controller.signal }
      );
      const payload = (await response
        .json()
        .catch(() => ({}))) as GifSearchApiResponse;

      if (controller.signal.aborted) {
        return;
      }

      if (!response.ok) {
        setItems([]);
        setErrorMessage(
          payload.message ?? "Busca de GIFs indisponível no momento."
        );
        return;
      }

      setItems(Array.isArray(payload.items) ? payload.items : []);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setItems([]);
      setErrorMessage("Falha de conexão ao buscar GIFs.");
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    const timer = window.setTimeout(() => {
      void runSearch(trimmed);
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [query, runSearch]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  function handleQueryChange(nextValue: string) {
    setQuery(nextValue);
    if (!nextValue.trim()) {
      abortRef.current?.abort();
      setItems([]);
      setHasSearched(false);
      setErrorMessage(null);
      setIsLoading(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void runSearch(query);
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

      {/* Nunca usar <form> aqui: GifPicker e renderizado dentro do <form> de PostComposer/CommentComposer. */}
      <div className="flex items-center gap-2">
        <Input
          type="search"
          placeholder="Ex.: comemorando, café, ideia..."
          value={query}
          onChange={(event) => handleQueryChange(event.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={80}
          className="h-8 text-sm"
          aria-label="Buscar GIF no GIPHY"
        />
        <Button
          type="button"
          size="sm"
          disabled={isLoading || !query.trim()}
          onClick={() => void runSearch(query)}
        >
          {isLoading ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Search aria-hidden="true" />
          )}
          Buscar
        </Button>
      </div>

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
