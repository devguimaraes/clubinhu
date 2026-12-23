"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import {
  AlertCircle,
  Archive,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  archiveTopicAction,
  createTopicAction,
  updateTopicAction,
} from "@/app/(admin)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface SerializedTopicItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sortOrder: number;
  archivedAt: string | null;
}

export interface TopicsManagerProps {
  topics: readonly SerializedTopicItem[];
}

export function TopicsManager({ topics }: TopicsManagerProps) {
  const router = useRouter();
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isCreating, setIsCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editSortOrder, setEditSortOrder] = useState("0");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsCreating(true);

    try {
      const result = await createTopicAction({
        slug: slug.trim(),
        name: name.trim(),
        description: description.trim() || null,
        sortOrder: Number(sortOrder),
      });
      if (!result.ok) {
        setErrorMessage(result.error ?? "Não foi possível criar o tópico.");
        return;
      }
      setSlug("");
      setName("");
      setDescription("");
      setSortOrder("0");
      router.refresh();
    } finally {
      setIsCreating(false);
    }
  }

  function startEdit(topic: SerializedTopicItem) {
    setEditingId(topic.id);
    setEditName(topic.name);
    setEditDescription(topic.description ?? "");
    setEditSortOrder(String(topic.sortOrder));
  }

  async function handleSaveEdit(
    event: FormEvent<HTMLFormElement>,
    topicId: string
  ) {
    event.preventDefault();
    setErrorMessage(null);
    setPendingId(topicId);

    try {
      const result = await updateTopicAction({
        topicId,
        payload: {
          name: editName.trim(),
          description: editDescription.trim() || null,
          sortOrder: Number(editSortOrder),
        },
      });
      if (!result.ok) {
        setErrorMessage(
          result.error ?? "Não foi possível atualizar o tópico."
        );
        return;
      }
      setEditingId(null);
      router.refresh();
    } finally {
      setPendingId(null);
    }
  }

  async function handleToggleArchive(topic: SerializedTopicItem) {
    setErrorMessage(null);
    setPendingId(topic.id);

    try {
      const result = await archiveTopicAction({
        topicId: topic.id,
        archived: topic.archivedAt === null,
      });
      if (!result.ok) {
        setErrorMessage(
          result.error ?? "Não foi possível alterar o status do tópico."
        );
        return;
      }
      router.refresh();
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Novo tópico</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            {errorMessage ? (
              <Alert variant="destructive">
                <AlertCircle aria-hidden="true" />
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="topic-name">Nome</Label>
                <Input
                  id="topic-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ex.: Analytics"
                  minLength={2}
                  maxLength={60}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="topic-slug">Slug</Label>
                <Input
                  id="topic-slug"
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                  placeholder="ex-analytics"
                  minLength={2}
                  maxLength={40}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="topic-order">Ordem</Label>
                <Input
                  id="topic-order"
                  type="number"
                  min={0}
                  max={10000}
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="topic-description">Descrição (opcional)</Label>
              <Input
                id="topic-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Resumo curto do tipo de conversa deste tópico."
                maxLength={240}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={isCreating}>
                {isCreating ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Plus aria-hidden="true" />
                )}
                Criar tópico
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {topics.map((topic) => {
          const isArchived = topic.archivedAt !== null;
          const isEditing = editingId === topic.id;
          const isPending = pendingId === topic.id;

          return (
            <Card key={topic.id} className="shadow-none">
              <CardContent className="space-y-3 pt-5">
                {isEditing ? (
                  <form
                    onSubmit={(event) => handleSaveEdit(event, topic.id)}
                    className="space-y-3"
                  >
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-xs">Nome</Label>
                        <Input
                          value={editName}
                          onChange={(event) => setEditName(event.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Ordem</Label>
                        <Input
                          type="number"
                          min={0}
                          max={10000}
                          value={editSortOrder}
                          onChange={(event) =>
                            setEditSortOrder(event.target.value)
                          }
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Descrição</Label>
                      <Input
                        value={editDescription}
                        onChange={(event) =>
                          setEditDescription(event.target.value)
                        }
                        maxLength={240}
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingId(null)}
                      >
                        Cancelar
                      </Button>
                      <Button type="submit" size="sm" disabled={isPending}>
                        Salvar
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">{topic.name}</span>
                        <span className="font-mono text-xs text-muted-foreground">
                          /{topic.slug}
                        </span>
                        <Badge variant="outline" className="font-mono">
                          #{topic.sortOrder}
                        </Badge>
                        {isArchived ? (
                          <Badge variant="secondary">Arquivado</Badge>
                        ) : null}
                      </div>
                      {topic.description ? (
                        <p className="text-xs text-muted-foreground">
                          {topic.description}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => startEdit(topic)}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        Editar
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleToggleArchive(topic)}
                      >
                        {isPending ? (
                          <Loader2
                            className="animate-spin"
                            aria-hidden="true"
                          />
                        ) : isArchived ? (
                          <RotateCcw className="size-3.5" aria-hidden="true" />
                        ) : (
                          <Archive className="size-3.5" aria-hidden="true" />
                        )}
                        {isArchived ? "Reativar" : "Arquivar"}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
