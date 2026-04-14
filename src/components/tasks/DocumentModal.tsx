"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { MarkdownContent } from "@/components/ui/MarkdownContent";

interface DocumentModalProps {
  title: string;
  content: string;
  onClose: () => void;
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
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <MarkdownContent content={content} variant="document" />
        </div>
      </div>
    </div>
  );
}
