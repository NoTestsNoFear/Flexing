import type { Metadata } from "next";
import { PostForm } from "@/components/posts/PostForm";

export const metadata: Metadata = {
  title: "Post — Flexing",
};

export default function NewPostPage() {
  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold font-mono text-[var(--text-primary)]">post</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Flex your work, roast something, or post a misc thread.
        </p>
      </div>
      <PostForm />
    </div>
  );
}
