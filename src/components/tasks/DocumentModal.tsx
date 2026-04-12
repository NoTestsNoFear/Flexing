"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

interface DocumentModalProps {
  title: string;
  content: string;
  onClose: () => void;
}

/** Minimal markdown renderer — handles headings, lists, bold, code blocks, paragraphs */
function renderMarkdown(md: string): string {
  return md
    // Code blocks
    .replace(/```[\s\S]*?```/g, (match) => {
      const code = match.slice(3, -3).replace(/^\w*\n/, "");
      return `<pre class="bg-[var(--bg-muted)] border border-[var(--border)] rounded-[var(--radius-sm)] p-4 text-xs overflow-x-auto my-3"><code>${code
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")}</code></pre>`;
    })
    // Headings
    .replace(
      /^### (.+)$/gm,
      '<h3 class="text-base font-semibold text-[var(--text-primary)] mt-6 mb-2">$1</h3>'
    )
    .replace(
      /^## (.+)$/gm,
      '<h2 class="text-lg font-bold text-[var(--text-primary)] mt-8 mb-3">$1</h2>'
    )
    .replace(
      /^# (.+)$/gm,
      '<h1 class="text-xl font-bold text-[var(--text-primary)] mt-6 mb-4">$1</h1>'
    )
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>')
    // Unordered lists
    .replace(
      /^- (.+)$/gm,
      '<li class="ml-4 text-sm text-[var(--text-secondary)] leading-relaxed list-disc">$1</li>'
    )
    // Numbered lists
    .replace(
      /^\d+\. (.+)$/gm,
      '<li class="ml-4 text-sm text-[var(--text-secondary)] leading-relaxed list-decimal">$1</li>'
    )
    // Paragraphs (lines that aren't already wrapped)
    .replace(
      /^(?!<[hluop]|<li|<pre)(.+)$/gm,
      '<p class="text-sm text-[var(--text-secondary)] leading-relaxed my-2">$1</p>'
    )
    // Blank lines
    .replace(/\n\n/g, "\n");
}

export function DocumentModal({ title, content, onClose }: DocumentModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  return (
    <div
      ref={overlayRef}
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      style={{ animation: "phase-fade-in 0.15s ease both" }}
    >
      <div
        className={cn(
          "relative w-full max-w-3xl max-h-[85vh] mx-4",
          "rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)]",
          "shadow-2xl flex flex-col overflow-hidden"
        )}
        style={{ animation: "card-slide-up 0.2s ease both" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div
          className="flex-1 overflow-y-auto px-6 py-5"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
        />
      </div>
    </div>
  );
}
