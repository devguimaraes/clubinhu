import type { Metadata } from "next";
import Link from "@/components/link";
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
import { requireCardholderOrRedirect } from "@/lib/server-guards";
import { getPostById, listCommentTree } from "@/modules/community";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Post",
};

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, runtime] = await Promise.all([params, getRuntimeContext()]);
  const session = await requireCardholderOrRedirect(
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
    <div className="mx-auto -my-4 flex w-full max-w-2xl flex-1 flex-col md:-my-6">
      {serializedPost.project ? null : <h1 className="sr-only">Post</h1>}
      <Button
        variant="ghost"
        className="mt-1 -ml-3 h-11 self-start md:mt-4"
        asChild
      >
        <Link href={serializedPost.project ? "/vitrine" : "/feed"}>
          <ArrowLeft aria-hidden="true" />
          {serializedPost.project ? "Vitrine" : "Timeline"}
        </Link>
      </Button>

      <PostCard
        post={serializedPost}
        viewerUserId={session.user.id}
        viewerIsAdmin={session.user.role === "admin"}
        isDetailView
      />

      <CommentTree
        postId={serializedPost.id}
        postAuthorId={serializedPost.authorId}
        comments={serializedComments}
        viewerUserId={session.user.id}
        viewerIsAdmin={session.user.role === "admin"}
      />
    </div>
  );
}
