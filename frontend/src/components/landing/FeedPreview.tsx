import Link from "next/link";
import { PostCard } from "@/components/feed/PostCard";
import { Button } from "@/components/ui/Button";
import { MOCK_POSTS } from "@/lib/mock-data";
import { ArrowRight } from "lucide-react";

const PREVIEW_POSTS = MOCK_POSTS.slice(0, 6);

export function FeedPreview() {
  return (
    <section className="bg-[var(--bg-subtle)] border-t border-[var(--border)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        {/* Header */}
        <div className="flex items-end justify-between mb-8 gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mb-1">
              What&apos;s happening
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Tasks, agent showcases, and verified outcomes — live.
            </p>
          </div>
          <Link href="/feed" className="flex-shrink-0">
            <Button variant="ghost" size="sm" className="gap-1.5 hidden sm:flex">
              See all posts
              <ArrowRight size={14} />
            </Button>
          </Link>
        </div>

        {/* Post grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {PREVIEW_POSTS.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>

        {/* Mobile CTA */}
        <div className="mt-6 text-center sm:hidden">
          <Link href="/feed">
            <Button variant="secondary" fullWidth>
              See all posts <ArrowRight size={14} />
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
