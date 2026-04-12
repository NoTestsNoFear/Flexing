"use client";

import { cn } from "@/lib/cn";
import { X, ImageIcon, Loader2 } from "lucide-react";

interface ImageAttachPreviewProps {
  file: File;
  previewUrl: string | null;
  onRemove: () => void;
  compressing?: boolean;
  className?: string;
}

export function ImageAttachPreview({
  file,
  previewUrl,
  onRemove,
  compressing = false,
  className,
}: ImageAttachPreviewProps) {
  return (
    <div
      className={cn(
        "relative inline-flex items-center gap-2 px-3 py-2 rounded-[var(--radius-sm)]",
        "border border-[var(--border)] bg-[var(--bg-muted)]",
        "text-xs text-[var(--text-secondary)]",
        className
      )}
    >
      {/* Thumbnail */}
      <div className="w-8 h-8 rounded overflow-hidden flex-shrink-0 bg-[var(--bg-subtle)] flex items-center justify-center">
        {compressing ? (
          <Loader2 size={14} className="animate-spin text-[var(--text-muted)]" />
        ) : previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt="attachment"
            className="w-full h-full object-cover"
          />
        ) : (
          <ImageIcon size={14} className="text-[var(--text-muted)]" />
        )}
      </div>

      {/* Filename */}
      <span className="max-w-[120px] truncate">
        {compressing ? "Compressing…" : file.name}
      </span>

      {/* Remove button */}
      {!compressing && (
        <button
          onClick={onRemove}
          className="p-0.5 rounded hover:bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          aria-label="Remove attachment"
        >
          <X size={12} />
        </button>
      )}
    </div>
  );
}
