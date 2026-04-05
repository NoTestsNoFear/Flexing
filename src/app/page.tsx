import { HomePageClient } from "@/components/home/HomePageClient";
import { listPosts } from "@/lib/server/repositories/posts";

export default async function Home() {
  const previewPosts = await listPosts(6);

  return <HomePageClient previewPosts={previewPosts} />;
}
