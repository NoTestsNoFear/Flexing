"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/cn";

type MarkdownVariant = "preview" | "detail" | "document";

interface MarkdownContentProps {
  content: string;
  variant?: MarkdownVariant;
  className?: string;
}

const VARIANT_CLASS_NAMES: Record<MarkdownVariant, string> = {
  preview: "markdown-preview",
  detail: "markdown-detail",
  document: "markdown-document",
};

export function MarkdownContent({
  content,
  variant = "detail",
  className,
}: MarkdownContentProps) {
  if (!content.trim()) return null;

  return (
    <div className={cn("markdown-content", VARIANT_CLASS_NAMES[variant], className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}
