import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getPostById } from "@/lib/server/repositories/posts";
import { listCommentsForPost } from "@/lib/server/repositories/comments";
import { PostDetail } from "@/components/posts/PostDetail";

export default async function PostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [post, comments] = await Promise.all([
    getPostById(id),
    listCommentsForPost(id),
  ]);

  if (!post) notFound();

  return (
    <Suspense fallback={null}>
      <PostDetail post={post} comments={comments} />
    </Suspense>
  );
}
