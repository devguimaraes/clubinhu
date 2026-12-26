import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import { mediaAssets, postLinkPreviews, users } from "@/db/schema";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import { createMediaUploadIntent } from "@/modules/media";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import {
  archiveTopic,
  assertSafeExternalUrl,
  countNewPostsSince,
  createComment,
  createPost,
  createTopic,
  deleteComment,
  deletePost,
  fetchLinkPreview,
  LINK_PREVIEW_MAX_BYTES,
  getPublicPost,
  listActiveTopics,
  listCommentTree,
  listFeedPosts,
  persistPostLinkPreview,
  sanitizeFtsQuery,
  searchPostsFts,
  setPostExternalShare,
  setPostPinned,
  toggleLike,
  updatePost,
} from "./index";

const PNG_HEADER = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

async function seedUser(
  db: Database,
  id: string,
  role: "member" | "admin" = "member"
): Promise<void> {
  const now = new Date();
  await db.insert(users).values({
    id,
    name: `User ${id}`,
    email: `${id}@clubinhu.test`,
    emailVerified: true,
    role,
    createdAt: now,
    updatedAt: now,
  });
}

describe("community module", () => {
  let ctx: TestD1Context;
  let db: Database;
  let storage: InMemoryMediaStorage;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    storage = new InMemoryMediaStorage();
    await seedUser(db, "admin-1", "admin");
    await seedUser(db, "alice", "member");
    await seedUser(db, "bob", "member");
  });

  afterEach(() => {
    ctx.close();
  });

  describe("topics", () => {
    it("restricts topic management to Admin and lists active topics ordered by sortOrder", async () => {
      const memberActor = { userId: "alice", role: "member" as const };
      const adminActor = { userId: "admin-1", role: "admin" as const };

      await expect(
        createTopic(db, memberActor, { slug: "geral", name: "Geral" })
      ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

      const t2 = await createTopic(db, adminActor, {
        slug: "estrategia",
        name: "Estratégia",
        sortOrder: 2,
      });
      const t1 = await createTopic(db, adminActor, {
        slug: "geral",
        name: "Geral",
        sortOrder: 0,
      });
      const tArchived = await createTopic(db, adminActor, {
        slug: "antigo",
        name: "Antigo",
        sortOrder: 1,
      });

      await archiveTopic(db, adminActor, tArchived.id, true);

      const active = await listActiveTopics(db);
      expect(active.map((t) => t.id)).toEqual([t1.id, t2.id]);
    });
  });

  describe("link preview anti-SSRF", () => {
    it("blocks localhost, private RFC1918, metadata, IPv6 loopback/mapped, decimal/hex/octal IPs, credentials, and non-standard ports", () => {
      const blockedUrls = [
        "http://localhost/",
        "http://localhost:8080/",
        "http://sub.localhost/",
        "http://printer.local/",
        "http://metadata.google.internal/computeMetadata/v1/",
        "http://service.internal/",
        "http://127.0.0.1/",
        "http://127.1/",
        "http://127.0.1/",
        "http://0.0.0.0/",
        "http://10.0.0.1/",
        "http://172.16.0.1/",
        "http://192.168.1.10/",
        "http://169.254.169.254/latest/meta-data/",
        "http://100.64.0.1/",
        "http://224.0.0.1/",
        "http://[::1]/",
        "http://[::]/",
        "http://[::ffff:127.0.0.1]/",
        "http://[::ffff:169.254.169.254]/",
        "http://[::ffff:7f00:1]/",
        "http://[fe80::1]/",
        "http://[fc00::1]/",
        "http://[fd12:3456::1]/",
        "http://2130706433/", // decimal 127.0.0.1
        "http://0x7f000001/", // hex 127.0.0.1
        "http://0x7f.0.0.1/", // hex dotted
        "http://0177.0.0.1/", // octal dotted
        "http://017700000001/", // octal integer
        "https://user:pass@example.com/",
        "https://example.com:8443/",
        "http://example.com:3000/",
        "ftp://example.com/file",
        "file:///etc/passwd",
        "javascript:alert(1)",
        "data:text/html,<script>alert(1)</script>",
      ];

      for (const bad of blockedUrls) {
        expect(() => assertSafeExternalUrl(bad), bad).toThrow();
      }

      expect(assertSafeExternalUrl("https://example.com/article").hostname).toBe(
        "example.com"
      );
      expect(assertSafeExternalUrl("http://example.com:80/post").hostname).toBe(
        "example.com"
      );
    });

    it("blocks redirect to private IP, enforces max redirects, rejects non-HTML, and enforces 512 KB stream cap", async () => {
      // Redirect para IP privado deve falhar sem fazer segundo fetch.
      let callCount = 0;
      const redirectToPrivate: typeof fetch = async () => {
        callCount += 1;
        return new Response(null, {
          status: 302,
          headers: { Location: "http://169.254.169.254/latest/meta-data/" },
        });
      };
      await expect(
        fetchLinkPreview("https://public.example.com/start", {
          fetchImpl: redirectToPrivate,
        })
      ).rejects.toMatchObject({ code: "SSRF_BLOCKED" });
      expect(callCount).toBe(1);

      // Loop de redirects acima do limite (max 3).
      const infiniteRedirect: typeof fetch = async () =>
        new Response(null, {
          status: 302,
          headers: { Location: "https://public.example.com/next" },
        });
      await expect(
        fetchLinkPreview("https://public.example.com/loop", {
          fetchImpl: infiniteRedirect,
        })
      ).rejects.toMatchObject({ code: "PREVIEW_FAILED" });

      // Non-HTML deve ser ignorado (retorna null).
      const nonHtml: typeof fetch = async () =>
        new Response("{}", {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      expect(
        await fetchLinkPreview("https://public.example.com/api", {
          fetchImpl: nonHtml,
        })
      ).toBeNull();

      // Stream sem fim: para em 512 KB, cancela a leitura e, sem titulo, nao tem previa.
      let cancelled = false;
      let emittedChunks = 0;
      const oversizedStream = new ReadableStream<Uint8Array>(
        {
          pull(controller) {
            emittedChunks += 1;
            controller.enqueue(new Uint8Array(256 * 1024));
          },
          cancel() {
            cancelled = true;
          },
        },
        new CountQueuingStrategy({ highWaterMark: 0 })
      );
      const hugeFetch: typeof fetch = async () =>
        new Response(oversizedStream, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      expect(
        await fetchLinkPreview("https://public.example.com/huge", {
          fetchImpl: hugeFetch,
        })
      ).toBeNull();
      expect(cancelled).toBe(true);
      expect(emittedChunks).toBeLessThanOrEqual(3);
    });

    it("keeps the preview of a page heavier than the cap, ignoring what comes after it", async () => {
      const head = `<head><meta property="og:title" content="Ação de março" /><meta property="og:image" content="/capa.png?w=1&amp;h=2" /></head>`;
      const late = `<meta property="og:description" content="Depois do teto" />`;
      const heavyFetch: typeof fetch = async () =>
        new Response(head + " ".repeat(LINK_PREVIEW_MAX_BYTES) + late, {
          status: 200,
          headers: { "Content-Type": "text/html" },
        });
      expect(
        await fetchLinkPreview("https://public.example.com/heavy", {
          fetchImpl: heavyFetch,
        })
      ).toMatchObject({
        title: "Ação de março",
        description: null,
        imageUrl: "https://public.example.com/capa.png?w=1&h=2",
      });
    });

    it("extracts plain-text Open Graph tags safely and persists best-effort preview", async () => {
      const topic = await createTopic(
        db,
        { userId: "admin-1", role: "admin" },
        { slug: "geral", name: "Geral" }
      );
      const post = await createPost(db, "alice", {
        topicId: topic.id,
        body: "Olha esse artigo https://public.example.com/post",
      });

      const ogFetch: typeof fetch = async () =>
        new Response(
          `<!doctype html><html><head>
            <meta property="og:title" content="Guia &lt;script&gt;alert(1)&lt;/script&gt; &amp; Dicas" />
            <meta property="og:description" content="Resumo limpo do artigo." />
            <meta property="og:image" content="javascript:alert(1)" />
            <meta property="og:site_name" content="Clubinhu Blog" />
          </head><body></body></html>`,
          { status: 200, headers: { "Content-Type": "text/html" } }
        );

      const saved = await persistPostLinkPreview(
        db,
        post.id,
        "https://public.example.com/post",
        { fetchImpl: ogFetch }
      );
      expect(saved?.title).toBe("Guia alert(1) & Dicas");
      expect(saved?.imageUrl).toBeNull();
      expect(saved?.siteName).toBe("Clubinhu Blog");

      const rows = await db
        .select()
        .from(postLinkPreviews)
        .where(eq(postLinkPreviews.postId, post.id));
      expect(rows).toHaveLength(1);
    });
  });

  describe("posts, media attachments (max 4 + IDOR), feed & FTS5", () => {
    it("enforces max 4 attachments, rejects foreign media (IDOR), verifies R2 magic bytes, and marks media pending_delete on deletePost", async () => {
      const topic = await createTopic(
        db,
        { userId: "admin-1", role: "admin" },
        { slug: "geral", name: "Geral" }
      );

      const aliceMediaIds: string[] = [];
      for (let i = 0; i < 5; i += 1) {
        const intent = await createMediaUploadIntent(db, storage, "alice", {
          purpose: "post",
          mimeType: "image/png",
          sizeBytes: 1024,
        });
        storage.setObjectMetadata(intent.storageKey, {
          size: 1024,
          contentType: "image/png",
          header: PNG_HEADER,
        });
        aliceMediaIds.push(intent.mediaAssetId);
      }

      const bobMedia = await createMediaUploadIntent(db, storage, "bob", {
        purpose: "post",
        mimeType: "image/png",
        sizeBytes: 1024,
      });

      // Mais de 4 anexos -> erro de validacao.
      await expect(
        createPost(db, "alice", {
          topicId: topic.id,
          body: "Anexos demais",
          mediaAssetIds: aliceMediaIds,
        })
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

      // Midia de outro usuario -> bloqueado contra IDOR.
      await expect(
        createPost(db, "alice", {
          topicId: topic.id,
          body: "Tentando usar mídia alheia",
          mediaAssetIds: [bobMedia.mediaAssetId],
        })
      ).rejects.toMatchObject({ code: "INVALID_MEDIA" });

      // 4 anexos validos com verificacao R2.
      const post = await createPost(
        db,
        "alice",
        {
          topicId: topic.id,
          body: "Post com 4 imagens",
          mediaAssetIds: aliceMediaIds.slice(0, 4),
        },
        { mediaStorage: storage }
      );
      expect(post.media).toHaveLength(4);
      expect(post.media.every((m) => m.status === "attached")).toBe(true);

      // Reuso da mesma midia ja anexada -> bloqueado.
      await expect(
        createPost(db, "alice", {
          topicId: topic.id,
          body: "Reusando",
          mediaAssetIds: [aliceMediaIds[0]!],
        })
      ).rejects.toMatchObject({ code: "INVALID_MEDIA" });

      // Apenas autor pode editar.
      await expect(
        updatePost(db, "bob", post.id, { body: "Hackeado" })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      // Apagar post marca midia como pending_delete e limpa FTS5.
      const deleted = await deletePost(
        db,
        { userId: "alice", role: "member" },
        post.id
      );
      expect(deleted.markedMediaCount).toBe(4);

      const assets = await db.select().from(mediaAssets);
      const aliceFirstFour = assets.filter((a) =>
        aliceMediaIds.slice(0, 4).includes(a.id)
      );
      expect(aliceFirstFour.every((a) => a.status === "pending_delete")).toBe(
        true
      );
    });

    it("supports pinned posts first, cursor pagination, new-post polling, and sanitized FTS5 search", async () => {
      const topic = await createTopic(
        db,
        { userId: "admin-1", role: "admin" },
        { slug: "estrategia", name: "Estratégia" }
      );
      const base = new Date("2026-12-20T10:00:00.000Z");

      const p1 = await createPost(
        db,
        "alice",
        { topicId: topic.id, body: "Estratégia de Reels para crescimento orgânico" },
        { now: new Date(base.getTime() + 1_000) }
      );
      const p2 = await createPost(
        db,
        "bob",
        { topicId: topic.id, body: "Checklist de edição de vídeo curto" },
        { now: new Date(base.getTime() + 2_000) }
      );
      const p3 = await createPost(
        db,
        "alice",
        { topicId: topic.id, body: "Como fechar clientes de social media" },
        { now: new Date(base.getTime() + 3_000) }
      );

      // Admin fixa o post mais antigo: deve aparecer no topo.
      await setPostPinned(db, { userId: "admin-1", role: "admin" }, p1.id, true);

      const page1 = await listFeedPosts(db, { limit: 2, topicSlug: "estrategia" });
      expect(page1.items.map((p) => p.id)).toEqual([p1.id, p3.id]);
      expect(page1.nextCursor).not.toBeNull();

      const page2 = await listFeedPosts(db, {
        limit: 2,
        topicSlug: "estrategia",
        cursor: page1.nextCursor!,
      });
      expect(page2.items.map((p) => p.id)).toEqual([p2.id]);
      expect(page2.nextCursor).toBeNull();

      // Uma por vez: a virada do fixado para o resto nao pula nem repete.
      const seen: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await listFeedPosts(db, { limit: 1, cursor });
        seen.push(...page.items.map((p) => p.id));
        cursor = page.nextCursor ?? undefined;
      } while (cursor && seen.length < 10);
      expect(seen).toEqual([p1.id, p3.id, p2.id]);
      expect(await countNewPostsSince(db, base)).toBe(3);

      // Mais comentados: ignora fixado e comentario apagado; empate vai para o mais novo.
      for (const body of ["um", "dois"]) {
        await createComment(db, "bob", { postId: p2.id, body });
      }
      const removed = await createComment(db, "bob", {
        postId: p1.id,
        body: "some",
      });
      await deleteComment(
        db,
        { userId: "bob", role: "member" },
        removed.id
      );
      const commented = await listFeedPosts(db, { sort: "commented", limit: 1 });
      expect(commented.items.map((p) => p.id)).toEqual([p2.id]);
      const commentedPage2 = await listFeedPosts(db, {
        sort: "commented",
        limit: 5,
        cursor: commented.nextCursor!,
      });
      expect(commentedPage2.items.map((p) => p.id)).toEqual([p3.id, p1.id]);
      await expect(
        listFeedPosts(db, { cursor: commented.nextCursor! })
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

      expect(
        await countNewPostsSince(db, new Date(base.getTime() + 1_500), {
          topicSlug: "estrategia",
        })
      ).toBe(2);

      // Busca FTS5 sem acento e com operadores maliciosos sanitizados.
      expect(sanitizeFtsQuery('estrategia OR ("reels" NOT foo*):bar')).toBe(
        '"estrategia"* "reels"* "foo"* "bar"*'
      );
      const found = await searchPostsFts(db, {
        query: 'estrategia OR ("organico"*)',
      });
      expect(found.map((p) => p.id)).toEqual([p1.id]);

      // Apenas operadores reservados -> retorna vazio sem erro de sintaxe SQLite.
      expect(await searchPostsFts(db, { query: "AND OR NOT NEAR () *" })).toEqual(
        []
      );
    });
  });

  describe("external sharing", () => {
    const admin = { userId: "admin-1", role: "admin" as const };

    it("keeps the text inside the club until the author allows it", async () => {
      const topic = await createTopic(db, admin, { slug: "geral", name: "Geral" });
      const post = await createPost(db, "alice", {
        topicId: topic.id,
        body: "Segredo de bastidor",
      });
      expect(post.allowExternalShare).toBe(false);
      expect(await getPublicPost(db, post.id)).toEqual({
        topicName: "Geral",
        isProject: false,
        commentCount: 0,
        shared: null,
      });

      await setPostExternalShare(db, "alice", post.id, true);
      expect((await getPublicPost(db, post.id))?.shared?.body).toBe(
        "Segredo de bastidor"
      );

      await setPostExternalShare(db, "alice", post.id, false);
      expect((await getPublicPost(db, post.id))?.shared).toBeNull();
    });

    it("lets only the author decide, and hides deleted posts", async () => {
      const topic = await createTopic(db, admin, { slug: "geral", name: "Geral" });
      const post = await createPost(db, "alice", {
        topicId: topic.id,
        body: "Texto",
        allowExternalShare: true,
      });
      for (const other of ["bob", "admin-1"]) {
        await expect(
          setPostExternalShare(db, other, post.id, false)
        ).rejects.toMatchObject({ status: 404 });
      }
      await deletePost(db, { userId: "alice", role: "member" }, post.id);
      expect(await getPublicPost(db, post.id)).toBeNull();
    });
  });

  describe("comment trees, tombstones & likes", () => {
    it("builds 3+ level nested comment tree in one indexed read and tombstones parent when deleted", async () => {
      const topic = await createTopic(
        db,
        { userId: "admin-1", role: "admin" },
        { slug: "geral", name: "Geral" }
      );
      const post = await createPost(db, "alice", {
        topicId: topic.id,
        body: "Discussão em árvore",
      });

      const base = new Date("2026-12-22T10:00:00.000Z");
      const root = await createComment(
        db,
        "alice",
        { postId: post.id, body: "Nível 0" },
        { now: new Date(base.getTime() + 1_000) }
      );
      const lvl1 = await createComment(
        db,
        "bob",
        { postId: post.id, parentCommentId: root.id, body: "Nível 1" },
        { now: new Date(base.getTime() + 2_000) }
      );
      const lvl2 = await createComment(
        db,
        "alice",
        { postId: post.id, parentCommentId: lvl1.id, body: "Nível 2" },
        { now: new Date(base.getTime() + 3_000) }
      );
      const lvl3 = await createComment(
        db,
        "bob",
        { postId: post.id, parentCommentId: lvl2.id, body: "Nível 3" },
        { now: new Date(base.getTime() + 4_000) }
      );

      expect(lvl3.depth).toBe(3);
      expect(lvl3.rootCommentId).toBe(root.id);

      // Apagar comentario pai com filhos -> vira tombstone preservando respostas.
      const deleteParent = await deleteComment(
        db,
        { userId: "alice", role: "member" },
        root.id
      );
      expect(deleteParent.mode).toBe("tombstoned");

      // Apagar folha -> removido fisicamente.
      const deleteLeaf = await deleteComment(
        db,
        { userId: "bob", role: "member" },
        lvl3.id
      );
      expect(deleteLeaf.mode).toBe("deleted");

      const tree = await listCommentTree(db, post.id);
      expect(tree).toHaveLength(1);
      expect(tree[0]?.isDeleted).toBe(true);
      expect(tree[0]?.body).toBe("");
      expect(tree[0]?.author).toBeNull();
      expect(tree[0]?.replies[0]?.id).toBe(lvl1.id);
      expect(tree[0]?.replies[0]?.replies[0]?.id).toBe(lvl2.id);
      expect(tree[0]?.replies[0]?.replies[0]?.replies).toHaveLength(0);
    });

    it("toggles likes idempotently on posts and comments", async () => {
      const topic = await createTopic(
        db,
        { userId: "admin-1", role: "admin" },
        { slug: "geral", name: "Geral" }
      );
      const post = await createPost(db, "alice", {
        topicId: topic.id,
        body: "Post curtível",
      });
      const comment = await createComment(db, "bob", {
        postId: post.id,
        body: "Comentário curtível",
      });

      expect(
        await toggleLike(db, "bob", { targetType: "post", targetId: post.id })
      ).toEqual({ liked: true, count: 1 });
      expect(
        await toggleLike(db, "alice", { targetType: "post", targetId: post.id })
      ).toEqual({ liked: true, count: 2 });
      expect(
        await toggleLike(db, "bob", { targetType: "post", targetId: post.id })
      ).toEqual({ liked: false, count: 1 });

      expect(
        await toggleLike(db, "alice", {
          targetType: "comment",
          targetId: comment.id,
        })
      ).toEqual({ liked: true, count: 1 });
    });
  });
});
