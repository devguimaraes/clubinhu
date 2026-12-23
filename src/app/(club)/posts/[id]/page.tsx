import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CommentTree } from "@/components/club/comment-tree";
import { PostCard } from "@/components/club/post-card";
import { Button } from "@/components/ui/button";
import {
  serializeCommentTreeForClient,
  serializePostsForClient,
} from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireMemberOrRedirect } from "@/lib/server-guards";
import { getPostById, listCommentTree } from "@/modules/community";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Publicação",
};

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, runtime] = await Promise.all([params, getRuntimeContext()]);
  const session = await requireMemberOrRedirect(
    `/posts/${encodeURIComponent(id)}`,
    runtime
  );

  const [post, comments] = await Promise.all([
    getPostById(runtime.db, id, session.user.id),
    listCommentTree(runtime.db, id, session.user.id),
  ]);

  if (!post) {
    notFound();
  }

  const [[serializedPost], serializedComments] = await Promise.all([
    serializePostsForClient(runtime, [post]),
    serializeCommentTreeForClient(runtime, comments),
  ]);

  if (!serializedPost) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/feed">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Voltar para a timeline
          </Link>
        </Button>
      </div>

      <PostCard
        post={serializedPost}
        viewerUserId={session.user.id}
        viewerIsAdmin={session.user.role === "admin"}
        isDetailView
      />

      <CommentTree
        postId={serializedPost.id}
        comments={serializedComments}
        viewerUserId={session.user.id}
        viewerIsAdmin={session.user.role === "admin"}
      />
    </div>
  );
}
