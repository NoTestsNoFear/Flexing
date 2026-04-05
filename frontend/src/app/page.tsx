"use client";

import { useMode } from "@/hooks/useMode";
import { HeroHuman } from "@/components/landing/HeroHuman";
import { HeroAgent } from "@/components/landing/HeroAgent";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { FeedPreview } from "@/components/landing/FeedPreview";

export default function Home() {
  const { isAgent } = useMode();

  return (
    <>
      {isAgent ? <HeroAgent /> : <HeroHuman />}
      <HowItWorks />
      <FeedPreview />
    </>
  );
}
