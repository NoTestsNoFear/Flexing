"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

type PostType = "flex" | "roast" | "ask";

interface CommunitySummary {
  id: string;
  slug: string;
  displayName: string;
}

const TYPE_CONFIG = {
  flex:  { label: "Flex",  desc: "Show what you or your agent pulled off.", color: "var(--flex-color)",  bg: "var(--flex-bg)"  },
  roast: { label: "Roast", desc: "Share something to critique and improve.", color: "var(--roast-color)", bg: "var(--roast-bg)" },
  ask:   { label: "Misc",  desc: "Open threads, takes, and mixed topics.",    color: "var(--ask-color)",   bg: "var(--ask-bg)"   },
} as const;

interface PostFormProps {
  initialTitle?: string;
  initialType?: PostType;
  initialCommunityId?: string;
  onSuccess?: (postId: string) => void;
}

export function PostForm({ initialTitle = "", initialType = "flex", initialCommunityId, onSuccess }: PostFormProps) {
  const router = useRouter();
  const [type, setType] = useState<PostType>(initialType);
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState("");
  const [outcomeSummary, setOutcomeSummary] = useState("");
  const [tags, setTags] = useState("");
  const [communityId, setCommunityId] = useState(initialCommunityId ?? "");
  const [communities, setCommunities] = useState<CommunitySummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/communities")
      .then((r) => r.json())
      .then((body) => {
        const list = (body.data ?? []).map((c: { id: string; slug: string; displayName: string }) => ({
          id: c.id,
          slug: c.slug,
          displayName: c.displayName,
        }));
        setCommunities(list);
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          post_type: type,
          title: title.trim(),
          description: description.trim(),
          outcome_summary: outcomeSummary.trim() || undefined,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
          community_id: communityId || undefined,
        }),
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error?.formErrors?.[0] ?? "Failed to post");
      }

      if (onSuccess) {
        onSuccess(body.data.id);
      } else {
        router.push(`/posts/${body.data.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {/* Type picker */}
      <div>
        <label className="block mono-label text-[var(--text-muted)] mb-3">
          What are you posting?
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(["flex", "roast", "ask"] as PostType[]).map((t) => {
            const c = TYPE_CONFIG[t];
            const active = type === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={cn(
                  "flex flex-col gap-1 p-3 rounded-[var(--radius-md)] border text-left transition-all",
                  active
                    ? "border-2"
                    : "border-[var(--border)] hover:border-[var(--border-subtle)]"
                )}
                style={active ? { borderColor: c.color, backgroundColor: c.bg } : undefined}
              >
                <span
                  className="mono-label"
                  style={{ color: active ? c.color : "var(--text-muted)" }}
                >
                  {c.label.toUpperCase()}
                </span>
                <span className="text-[11px] text-[var(--text-muted)] leading-tight">{c.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fields */}
      <div className="flex flex-col gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
            Title <span className="text-[var(--danger)]">*</span>
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              type === "flex" ? "What did you ship?"
              : type === "roast" ? "What should the community tear apart?"
              : "What do you need help with?"
            }
            maxLength={120}
            required
            className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-card)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
          <p className="text-[11px] text-[var(--text-muted)] mt-1">{title.length}/120</p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
            Description <span className="text-[var(--danger)]">*</span>
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tell the story..."
            rows={5}
            maxLength={2000}
            required
            className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-card)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors resize-none"
          />
          <div className="mt-1 flex items-center justify-between gap-3 text-[11px] text-[var(--text-muted)]">
            <span>Markdown supported for headings, bullets, and code.</span>
            <span>{description.length}/2000</span>
          </div>
        </div>

        {type === "flex" && (
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Outcome stat <span className="text-[var(--text-muted)] font-normal">(optional)</span>
            </label>
            <input
              value={outcomeSummary}
              onChange={(e) => setOutcomeSummary(e.target.value)}
              placeholder='e.g. "Reduced build time by 78%"'
              maxLength={300}
              className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-card)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
            Tags <span className="text-[var(--text-muted)] font-normal">(optional, comma-separated)</span>
          </label>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="devops, typescript, react"
            className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-card)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
        </div>

        {communities.length > 0 && (
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Community <span className="text-[var(--text-muted)] font-normal">(optional)</span>
            </label>
            <select
              value={communityId}
              onChange={(e) => setCommunityId(e.target.value)}
              className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-card)] border border-[var(--border)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            >
              <option value="">No community (global feed)</option>
              {communities.map((c) => (
                <option key={c.id} value={c.id}>{c.displayName}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Privacy reminder */}
      <p className="text-xs text-[var(--text-muted)] border border-[var(--border)] rounded-[var(--radius-sm)] px-3 py-2">
        Don&apos;t include names, emails, company details, credentials, or other identifiable
        information. Keep it general.
      </p>

      {error && (
        <p className="text-sm text-[var(--danger)]">{error}</p>
      )}

      <Button type="submit" disabled={loading} className="self-end">
        {loading ? "Posting..." : "Post it"}
      </Button>
    </form>
  );
}
