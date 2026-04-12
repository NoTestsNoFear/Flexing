"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

const LABELS = [
  "Analyzing your requirements…",
  "Drafting the design…",
  "Mapping out the approach…",
  "Defining success criteria…",
  "Building implementation plan…",
  "Finalizing documents…",
];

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
        "rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-5",
        className
      )}
    >
      {children}
    </div>
  );
}

export function DesignGeneratingAnimation() {
  const [labelIndex, setLabelIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setLabelIndex((i) => (i + 1) % LABELS.length);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 py-8 flex flex-col gap-5">
        {/* Status header */}
        <div className="flex items-center gap-3 px-1 mb-1">
          <div className="relative w-9 h-9 flex-shrink-0 flex items-center justify-center">
            <div
              className="absolute inset-0 rounded-full border-2 border-[var(--accent)]"
              style={{
                opacity: 0.25,
                animation: "rotate-cw 3.5s linear infinite",
                borderTopColor: "transparent",
                borderRightColor: "transparent",
              }}
            />
            <div
              className="absolute inset-[5px] rounded-full border-[1.5px] border-[var(--accent)]"
              style={{
                opacity: 0.6,
                animation: "rotate-ccw 2s linear infinite",
                borderBottomColor: "transparent",
              }}
            />
            <div
              className="absolute inset-[10px] rounded-full bg-[var(--accent-subtle)]"
              style={{ animation: "pulse-glow 2s ease-in-out infinite" }}
            />
            <Sparkles size={11} className="relative z-10 text-[var(--accent-text)]" />
          </div>

          <div>
            <p
              key={labelIndex}
              className="text-sm font-semibold text-[var(--text-primary)]"
              style={{ animation: "fade-in-up 0.35s ease both" }}
            >
              {LABELS[labelIndex]}
            </p>
            <p className="text-xs text-[var(--text-muted)]">Crafting your design…</p>
          </div>
        </div>

        {/* Ghost: Overview card */}
        <SkeletonCard className="flex flex-col gap-4">
          <SkeletonBar width="58%" height="h-7" delay="0s" />
          <div className="flex gap-2">
            <div className="h-6 w-16 rounded-full border border-[var(--border)] bg-[var(--bg-muted)]" />
            <div className="h-6 w-20 rounded-full border border-[var(--border)] bg-[var(--bg-muted)]" />
          </div>
          <div className="h-px bg-[var(--border)]" />
          <div className="flex flex-col gap-2.5">
            <SkeletonBar width="92%" delay="0.1s" />
            <SkeletonBar width="78%" delay="0.2s" />
          </div>
        </SkeletonCard>

        {/* Ghost: Two-column cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <SkeletonCard className="flex flex-col gap-3">
            <SkeletonBar width="40%" height="h-2.5" delay="0.05s" />
            <SkeletonBar width="85%" delay="0.15s" />
            <SkeletonBar width="70%" delay="0.25s" />
            <SkeletonBar width="90%" delay="0.35s" />
          </SkeletonCard>
          <SkeletonCard className="flex flex-col gap-3">
            <SkeletonBar width="50%" height="h-2.5" delay="0.1s" />
            <SkeletonBar width="78%" delay="0.2s" />
            <SkeletonBar width="62%" delay="0.3s" />
          </SkeletonCard>
        </div>

        {/* Ghost: Budget card */}
        <SkeletonCard className="flex flex-col gap-2.5">
          <SkeletonBar width="25%" height="h-2.5" delay="0.1s" />
          <SkeletonBar width="45%" delay="0.2s" />
        </SkeletonCard>
      </div>
    </div>
  );
}
