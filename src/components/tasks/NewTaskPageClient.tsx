"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { DiscoveryChat } from "@/components/tasks/DiscoveryChat";
import { DesignReview, type DesignSummary } from "@/components/tasks/DesignReview";
import { DesignGeneratingAnimation } from "@/components/tasks/DesignGeneratingAnimation";
import { useStreamingChat } from "@/hooks/useStreamingChat";
import type { TaskType, UserProfile } from "@/types";

// ─── Types ───────────────────────────────────────────────────────────────────

type Phase = "discovery" | "generating" | "review" | "published";

const VALID_TASK_TYPES: TaskType[] = [
  "content",
  "data-analysis",
  "automation",
  "research",
  "workflow",
];

// ─── Parsing helpers ─────────────────────────────────────────────────────────

function extractDesign(content: string): string | null {
  const match = content.match(/<design>([\s\S]*?)<\/design>/);
  return match ? match[1].trim() : null;
}

function extractImplementationPlan(content: string): string | null {
  const match = content.match(/<implementation_plan>([\s\S]*?)<\/implementation_plan>/);
  return match ? match[1].trim() : null;
}

function hasReadyTag(content: string): boolean {
  return /<ready\s*\/?>/.test(content);
}

/** Strip inline markdown (bold, italic, code, links) so plain-text fields read naturally. */
function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, "$1")
    .replace(/(?<!_)_(?!_)(.+?)(?<!_)_(?!_)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
}

function extractSection(md: string, name: string): string {
  const re = new RegExp(`##\\s+${name}\\s*\\n([\\s\\S]*?)(?=\\n##\\s+|$)`, "i");
  const m = md.match(re);
  return m ? stripInlineMarkdown(m[1].trim()) : "";
}

function extractBullets(section: string): string[] {
  return section
    .split("\n")
    .map((l) => stripInlineMarkdown(l.replace(/^\s*(?:[-*]|\d+\.)\s*/, "").trim()))
    .filter(Boolean);
}

/** Parse a markdown design document into the editable DesignSummary shape. */
function parseDesignToSummary(md: string): DesignSummary {
  const titleMatch = md.match(/^#\s+(.+?)\s*$/m);
  const title = titleMatch ? stripInlineMarkdown(titleMatch[1].trim()) : "Untitled task";

  const overview = extractSection(md, "Overview");
  const typeRaw = extractSection(md, "Type").toLowerCase();
  const type = VALID_TASK_TYPES.find((t) => typeRaw.includes(t)) ?? "content";

  const approach = extractBullets(extractSection(md, "Approach"));
  const requirements = extractBullets(extractSection(md, "Requirements"));
  const successCriteria = extractBullets(extractSection(md, "Success Criteria"));
  const deliverable = extractSection(md, "Deliverable");

  const budgetText = extractSection(md, "Budget");
  const budgetMatch = budgetText.match(/\$?(\d+)\s*(?:-|–|—|to)\s*\$?(\d+)/i);
  const budget = budgetMatch
    ? { min: Number(budgetMatch[1]), max: Number(budgetMatch[2]), currency: "USD" as const }
    : undefined;

  return {
    title,
    type,
    overview,
    approach,
    requirements,
    successCriteria,
    deliverable,
    budget,
  };
}

/** Serialize the editable summary back to a design.md string. */
function summaryToDesignMarkdown(s: DesignSummary): string {
  const lines: string[] = [`# ${s.title}`, "", "## Overview", s.overview, ""];
  lines.push("## Type", s.type, "");
  lines.push("## Approach");
  s.approach.forEach((a, i) => lines.push(`${i + 1}. ${a}`));
  lines.push("", "## Requirements");
  s.requirements.forEach((r) => lines.push(`- ${r}`));
  lines.push("", "## Success Criteria");
  s.successCriteria.forEach((c) => lines.push(`- ${c}`));
  lines.push("", "## Deliverable", s.deliverable, "");
  if (s.budget) {
    lines.push("## Budget", `$${s.budget.min}-$${s.budget.max} USD`, "");
  }
  return lines.join("\n");
}

/** Read a full SSE-like text stream from /api/chat and return the accumulated body. */
async function readTextStream(res: Response): Promise<string> {
  if (!res.ok || !res.body) throw new Error("Stream failed");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let accumulated = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    accumulated += decoder.decode(value, { stream: true });
  }
  return accumulated;
}

// ─── Published checkmark ─────────────────────────────────────────────────────

function PublishedScreen() {
  return (
    <div
      className="flex flex-col items-center justify-center flex-1 gap-4"
      style={{ animation: "phase-fade-in 0.3s ease both" }}
    >
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
        <circle cx="32" cy="32" r="28" stroke="var(--accent)" strokeWidth="2" opacity="0.2" />
        <polyline
          points="18,32 28,42 46,22"
          stroke="var(--accent)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="60"
          strokeDashoffset="60"
          style={{ animation: "checkmark-draw 0.45s ease 0.1s forwards" }}
        />
      </svg>
      <p className="text-sm font-medium text-[var(--text-primary)]">Task published!</p>
      <p className="text-xs text-[var(--text-muted)]">Redirecting…</p>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

export function NewTaskPageClient({ viewer }: { viewer: UserProfile }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("discovery");
  const [summary, setSummary] = useState<DesignSummary | null>(null);
  const [designDocument, setDesignDocument] = useState<string>("");
  const [implementationPlan, setImplementationPlan] = useState<string>("");
  const [publishing, setPublishing] = useState(false);
  const [refining, setRefining] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [publishedTaskId, setPublishedTaskId] = useState<string | null>(null);

  const regenTimerRef = useRef<number | null>(null);
  const skipNextRegenRef = useRef(false);
  const didStartGenerateRef = useRef(false);

  // Discovery streaming — DiscoveryChat reads messages/progress from here.
  const handleDiscoveryFinish = useCallback((message: { content: string }) => {
    if (hasReadyTag(message.content)) {
      setPhase("generating");
    }
  }, []);

  const discovery = useStreamingChat({
    api: "/api/chat",
    onFinish: handleDiscoveryFinish,
  });

  // When we enter the generating phase, fire the one-shot document generation.
  useEffect(() => {
    if (phase !== "generating") {
      didStartGenerateRef.current = false;
      return;
    }
    if (didStartGenerateRef.current) return;
    didStartGenerateRef.current = true;

    void (async () => {
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "generate",
            messages: discovery.messages.map(({ role, content }) => ({ role, content })),
          }),
        });
        const accumulated = await readTextStream(res);
        const design = extractDesign(accumulated);
        const plan = extractImplementationPlan(accumulated);
        if (design && plan) {
          skipNextRegenRef.current = true;
          setDesignDocument(design);
          setImplementationPlan(plan);
          setSummary(parseDesignToSummary(design));
          setPhase("review");
        } else {
          // Parsing failed — drop back to discovery so the user can retry.
          setPhase("discovery");
        }
      } catch (err) {
        console.error("Design generation failed:", err);
        setPhase("discovery");
      }
    })();
  }, [phase, discovery.messages]);

  // Redirect after the published checkmark animation plays.
  useEffect(() => {
    if (phase === "published" && publishedTaskId) {
      const timer = setTimeout(() => {
        router.push(`/tasks/${publishedTaskId}`);
        router.refresh();
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [phase, publishedTaskId, router]);

  // Debounced implementation-plan regeneration when the user edits the summary inline.
  useEffect(() => {
    if (phase !== "review" || !summary) return;
    if (skipNextRegenRef.current) {
      skipNextRegenRef.current = false;
      return;
    }
    if (regenTimerRef.current) window.clearTimeout(regenTimerRef.current);
    regenTimerRef.current = window.setTimeout(() => {
      void triggerPlanRegeneration();
    }, 1000);
    return () => {
      if (regenTimerRef.current) window.clearTimeout(regenTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary, phase]);

  async function triggerPlanRegeneration() {
    if (!summary) return;
    setRegenerating(true);
    try {
      const updatedDesign = summaryToDesignMarkdown(summary);
      setDesignDocument(updatedDesign);
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "generate",
          messages: [
            {
              role: "user",
              content: `The user edited the design directly. Here is the updated design document:\n\n${updatedDesign}\n\nKeep <design> exactly as above and regenerate <implementation_plan> to match.`,
            },
          ],
        }),
      });
      const accumulated = await readTextStream(res);
      const plan = extractImplementationPlan(accumulated);
      if (plan) setImplementationPlan(plan);
    } catch (err) {
      console.error("Plan regeneration failed:", err);
    } finally {
      setRegenerating(false);
    }
  }

  async function handleRefine(request: string) {
    if (!summary || refining) return;
    setRefining(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "generate",
          messages: [
            {
              role: "user",
              content: `Here is the current design document:\n\n${designDocument}\n\nHere is the current implementation plan:\n\n${implementationPlan}\n\nUser refinement request: "${request}"\n\nOutput the updated <design> and <implementation_plan>.`,
            },
          ],
        }),
      });
      const accumulated = await readTextStream(res);
      const design = extractDesign(accumulated);
      const plan = extractImplementationPlan(accumulated);
      if (design) {
        skipNextRegenRef.current = true;
        setDesignDocument(design);
        setSummary(parseDesignToSummary(design));
      }
      if (plan) setImplementationPlan(plan);
    } catch (err) {
      console.error("Refinement failed:", err);
    } finally {
      setRefining(false);
    }
  }

  async function handlePublish() {
    if (!summary) return;
    setPublishing(true);
    try {
      const payload = {
        title: summary.title,
        description: summary.overview,
        type: summary.type,
        designDocument,
        implementationPlan,
        budget: summary.budget,
      };
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("Failed to publish task.");
      const body = (await response.json()) as { data: { id: string } };
      setPublishedTaskId(body.data.id);
      setPhase("published");
    } catch (err) {
      console.error("Publish failed:", err);
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 56px)" }}>
      {/* Top bar */}
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 border-b border-[var(--border)] bg-[var(--bg-card)]">
        <div className="min-w-0">
          <h1 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">
            Post a task
          </h1>
          <p className="text-xs text-[var(--text-muted)] truncate">
            {viewer.activeOrganizationId
              ? "Posting to your organization"
              : `Posting as ${viewer.displayName}`}
          </p>
        </div>
      </div>

      {/* Discovery */}
      {phase === "discovery" && (
        <div
          className="flex-1 min-h-0 flex flex-col"
          style={{ animation: "phase-fade-in 0.25s ease both" }}
        >
          <DiscoveryChat
            messages={discovery.messages}
            isLoading={discovery.isLoading}
            error={discovery.error}
            onSend={(content) => void discovery.sendMessage(content, "discovery")}
          />
        </div>
      )}

      {/* Generating */}
      {phase === "generating" && (
        <div
          className="flex-1 min-h-0 flex flex-col"
          style={{ animation: "phase-fade-in 0.25s ease both" }}
        >
          <DesignGeneratingAnimation />
        </div>
      )}

      {/* Review */}
      {phase === "review" && summary && (
        <div
          className="flex-1 min-h-0 overflow-hidden"
          style={{ animation: "phase-fade-in 0.25s ease both" }}
        >
          <DesignReview
            summary={summary}
            designDocument={designDocument}
            implementationPlan={implementationPlan}
            onSummaryChange={setSummary}
            onPublish={handlePublish}
            onRefine={handleRefine}
            isPublishing={publishing}
            isRefining={refining}
            isRegenerating={regenerating}
          />
        </div>
      )}

      {/* Published */}
      {phase === "published" && (
        <div className="flex-1 min-h-0 flex flex-col">
          <PublishedScreen />
        </div>
      )}
    </div>
  );
}
