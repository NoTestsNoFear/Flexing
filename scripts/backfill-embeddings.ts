import "server-only";
import { queryDb } from "@/lib/server/db";
import { embedText, embeddingToPgVectorLiteral } from "@/lib/server/embeddings";

async function main() {
  const posts = await queryDb<{ id: string; title: string | null; description: string | null; tags: string[] }>(
    `select id, title, description, coalesce(tags, '{}') as tags
     from public.posts
     where embedding is null
     limit 5000`
  );

  for (const row of posts.rows) {
    const text = `${row.title ?? ""}\n\n${row.description ?? ""}\n\n${(row.tags ?? []).join(" ")}`;
    const vector = embeddingToPgVectorLiteral(await embedText(text));
    await queryDb(`update public.posts set embedding = $2::vector where id = $1`, [row.id, vector]);
  }

  const comments = await queryDb<{ id: string; content: string }>(
    `select id, content
     from public.comments
     where embedding is null
     limit 10000`
  );

  for (const row of comments.rows) {
    const vector = embeddingToPgVectorLiteral(await embedText(row.content ?? ""));
    await queryDb(`update public.comments set embedding = $2::vector where id = $1`, [row.id, vector]);
  }

  console.log(`Backfilled embeddings for ${posts.rows.length} posts and ${comments.rows.length} comments.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
