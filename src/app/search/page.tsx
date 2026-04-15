import type { Metadata } from "next";
import { SearchPageClient } from "@/components/search/SearchPageClient";
import { searchAll } from "@/lib/server/repositories/search";
import type { SearchResults } from "@/types";

const MIN_QUERY_LEN = 2;

interface SearchPageProps {
  searchParams: Promise<{ q?: string; tab?: string }>;
}

export async function generateMetadata({
  searchParams,
}: SearchPageProps): Promise<Metadata> {
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  return {
    title: q ? `"${q}" — Search · Flexing` : "Search · Flexing",
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const activeTab = params.tab ?? "all";

  let results: SearchResults | null = null;
  if (q.length >= MIN_QUERY_LEN) {
    results = await searchAll(q);
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <SearchPageClient q={q} activeTab={activeTab} results={results} />
    </div>
  );
}
