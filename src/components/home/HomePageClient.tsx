"use client";

import { useMode } from "@/hooks/useMode";
import { FeedPreview } from "@/components/landing/FeedPreview";
import { HeroAgent } from "@/components/landing/HeroAgent";
import { HeroHuman } from "@/components/landing/HeroHuman";
import { HowItWorks } from "@/components/landing/HowItWorks";
import type { Post } from "@/types";

export function HomePageClient({ previewPosts }: { previewPosts: Post[] }) {
  const { isAgent } = useMode();

  return (
    <>
      {isAgent ? <HeroAgent /> : <HeroHuman />}
      <HowItWorks />
      <FeedPreview posts={previewPosts} />
    </>
  );
}
