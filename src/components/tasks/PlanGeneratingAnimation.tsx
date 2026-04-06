"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

const LABELS = [
  "Analyzing your request\u2026",
  "Structuring the workflow\u2026",
  "Writing execution steps\u2026",
  "Defining success criteria\u2026",
  "Finalizing your plan\u2026",
];

// Shimmering placeholder bar — mirrors the skeleton of the review page
function SkeletonBar({
  width,
  height = "h-3",
  delay = "0s",
  className,
}: {
  width: string;
  height?: string;
  delay?: string;
  className?: string;
}) {
  return (
    <div
      className={cn("rounded-full", height, className)}
      style={{
        width,
        background:
          "linear-gradient(90deg, var(--bg-muted) 25%, var(--border) 50%, var(--bg-muted) 75%)",
        backgroundSize: "200% 100%",
        animation: `shimmer 1.8s ease-in-out ${delay} infinite`,
      }}
    />
  );
}

function SkeletonCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5",
        className
      )}
    >
      {children}
    </div>
  );
}

export function PlanGeneratingAnimation() {
  const [labelIndex, setLabelIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setLabelIndex((i) => (i + 1) % LABELS.length);
    }, 1600);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 py-8 flex flex-col gap-5">

        {/* ── Status header ── */}
        <div className="flex items-center gap-3 px-1 mb-1">
          {/* Spinning orb */}
          <div className="relative w-9 h-9 flex-shrink-0 flex items-center justify-center">
            {/* Outer arc */}
            <div
              className="absolute inset-0 rounded-full border-2 border-[var(--accent)]"
              style={{
                opacity: 0.25,
                animation: "rotate-cw 3.5s linear infinite",
                borderTopColor: "transparent",
                borderRightColor: "transparent",
              }}
            />
            {/* Inner arc */}
            <div
              className="absolute inset-[5px] rounded-full border-[1.5px] border-[var(--accent)]"
              style={{
                opacity: 0.6,
                animation: "rotate-ccw 2s linear infinite",
                borderBottomColor: "transparent",
              }}
            />
            {/* Core glow */}
            <div
              className="absolute inset-[10px] rounded-full bg-[var(--accent-subtle)]"
              style={{ animation: "pulse-glow 2s ease-in-out infinite" }}
            />
            <Sparkles
              size={11}
              className="relative z-10 text-[var(--accent-text)]"
            />
          </div>

          {/* Cycling label */}
          <div>
            <p
              key={labelIndex}
              className="text-sm font-semibold text-[var(--text-primary)]"
              style={{ animation: "fade-in-up 0.35s ease both" }}
            >
              {LABELS[labelIndex]}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Your plan is being assembled
            </p>
          </div>
        </div>

        {/* ── Ghost: Hero card (title + type + description) ── */}
        <SkeletonCard className="flex flex-col gap-4">
          {/* Title */}
          <SkeletonBar width="58%" height="h-7" delay="0s" />

          {/* Type pills */}
          <div className="flex gap-2">
            {(["62px", "96px", "76px"] as const).map((w, i) => (
              <div
                key={i}
                className="h-6 rounded-full border border-[var(--border)] bg-[var(--bg-muted)]"
                style={{ width: w }}
              />
            ))}
          </div>

          {/* Divider */}
          <div className="h-px bg-[var(--border)]" />

          {/* Description lines */}
          <div className="flex flex-col gap-2.5">
            <SkeletonBar width="92%" delay="0.1s" />
            <SkeletonBar width="78%" delay="0.2s" />
            <SkeletonBar width="85%" delay="0.3s" />
          </div>
        </SkeletonCard>

        {/* ── Ghost: Two-column (Steps + Criteria) ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

          {/* Steps */}
          <SkeletonCard className="flex flex-col gap-3">
            <SkeletonBar width="45%" height="h-2.5" delay="0.05s" />
            {[
              { w: "70%", d: "0.15s" },
              { w: "55%", d: "0.25s" },
              { w: "75%", d: "0.35s" },
              { w: "60%", d: "0.45s" },
            ].map(({ w, d }, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-[var(--accent-subtle)] flex-shrink-0" />
                <SkeletonBar width={w} delay={d} />
              </div>
            ))}
          </SkeletonCard>

          {/* Criteria */}
          <SkeletonCard className="flex flex-col gap-3">
            <SkeletonBar width="45%" height="h-2.5" delay="0.05s" />
            {[
              { w: "78%", d: "0.2s" },
              { w: "62%", d: "0.3s" },
              { w: "72%", d: "0.4s" },
            ].map(({ w, d }, i) => (
              <div key={i} className="flex items-center gap-2.5">
                <div className="w-4 h-4 rounded-full bg-[var(--bg-muted)] border border-[var(--border)] flex-shrink-0" />
                <SkeletonBar width={w} delay={d} />
              </div>
            ))}
          </SkeletonCard>
        </div>

        {/* ── Ghost: Deliverable ── */}
        <SkeletonCard className="flex flex-col gap-2.5">
          <SkeletonBar width="32%" height="h-2.5" delay="0.1s" />
          <SkeletonBar width="88%" delay="0.2s" />
          <SkeletonBar width="64%" delay="0.3s" />
        </SkeletonCard>

      </div>
    </div>
  );
}
