"use client";

import {
  useState,
  useRef,
  useCallback,
  type KeyboardEvent,
  type ChangeEvent,
} from "react";
import { cn } from "@/lib/cn";
import { ImageAttachPreview } from "@/components/chat/ImageAttachPreview";
import { useImageCompression } from "@/hooks/useImageCompression";
import { Button } from "@/components/ui/Button";
import { Paperclip, Send, AlertCircle } from "lucide-react";

interface ChatInputProps {
  onSend: (content: string, imageNote?: string) => void;
  isLoading?: boolean;
  placeholder?: string;
  disabled?: boolean;
}

export function ChatInput({
  onSend,
  isLoading = false,
  placeholder = "Describe what you need…",
  disabled = false,
}: ChatInputProps) {
  const [text, setText]             = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef                = useRef<HTMLInputElement>(null);
  const textareaRef                 = useRef<HTMLTextAreaElement>(null);

  const { compress, compressing, error: compressionError } = useImageCompression();

  const canSend = (text.trim().length > 0 || attachment !== null) && !isLoading && !compressing && !disabled;

  // Auto-resize textarea
  function handleTextChange(e: ChangeEvent<HTMLTextAreaElement>) {
    setText(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }

  // Send on Enter (Shift+Enter = newline)
  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const handleSend = useCallback(() => {
    if (!canSend) return;

    let content = text.trim();

    // Append image note to text if there's an attachment
    if (attachment) {
      content += content ? `\n\n[Image attached: ${attachment.name}]` : `[Image attached: ${attachment.name}]`;
    }

    onSend(content);
    setText("");
    setAttachment(null);
    setPreviewUrl(null);

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [canSend, text, attachment, onSend]);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input so the same file can be re-selected
    e.target.value = "";

    const compressed = await compress(file);
    if (!compressed) return;

    setAttachment(compressed);
    const url = URL.createObjectURL(compressed);
    setPreviewUrl(url);
  }

  function removeAttachment() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setAttachment(null);
    setPreviewUrl(null);
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Attachment preview */}
      {(attachment || compressing) && (
        <div className="px-1">
          <ImageAttachPreview
            file={attachment ?? new File([], "")}
            previewUrl={previewUrl}
            onRemove={removeAttachment}
            compressing={compressing}
          />
        </div>
      )}

      {/* Compression error */}
      {compressionError && (
        <p className="flex items-center gap-1.5 text-xs text-[var(--danger)] px-1">
          <AlertCircle size={12} />
          {compressionError}
        </p>
      )}

      {/* Input row */}
      <div className={cn(
        "flex items-end gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-base)]",
        "p-2 transition-all duration-150",
        "focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)] focus-within:ring-opacity-20"
      )}>
        {/* Image attach button */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading || compressing || disabled}
          className={cn(
            "p-2 rounded-lg transition-colors flex-shrink-0",
            "text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]",
            "disabled:opacity-40 disabled:cursor-not-allowed"
          )}
          aria-label="Attach image"
        >
          <Paperclip size={16} />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />

        {/* Text area */}
        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={isLoading || disabled}
          rows={1}
          className={cn(
            "flex-1 resize-none bg-transparent outline-none",
            "text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]",
            "leading-relaxed py-1.5 min-h-[36px] max-h-[160px]",
            "disabled:opacity-50"
          )}
        />

        {/* Send button */}
        <Button
          size="sm"
          onClick={handleSend}
          disabled={!canSend}
          loading={isLoading}
          className="flex-shrink-0 h-9 w-9 p-0 rounded-lg"
          aria-label="Send"
        >
          {!isLoading && <Send size={15} />}
        </Button>
      </div>

      <p className="text-[10px] text-[var(--text-muted)] text-right pr-1">
        Enter to send · Shift+Enter for new line
      </p>
    </div>
  );
}
