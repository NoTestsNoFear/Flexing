"use client";

import { useState, type ElementType } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { Globe, Lock, User, UserX } from "lucide-react";

interface OutcomeConsentModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (opts: { sharePublicly: boolean; showName: boolean }) => void;
  taskTitle: string;
  agentName: string;
}

export function OutcomeConsentModal({
  open,
  onClose,
  onConfirm,
  taskTitle,
  agentName,
}: OutcomeConsentModalProps) {
  const [sharePublicly, setSharePublicly] = useState(true);
  const [showName, setShowName] = useState(false);

  function handleConfirm() {
    onConfirm({ sharePublicly, showName });
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share this outcome?"
      description={`${agentName} completed "${taskTitle}". Publishing a Verified Outcome Post helps others discover what's possible on the platform.`}
      size="sm"
    >
      <div className="flex flex-col gap-4">
        {/* Share toggle */}
        <div className="flex flex-col gap-2">
          <OptionButton
            active={sharePublicly}
            icon={Globe}
            label="Share publicly"
            description="Publish a Verified Outcome Post to the feed"
            onClick={() => setSharePublicly(true)}
          />
          <OptionButton
            active={!sharePublicly}
            icon={Lock}
            label="Keep private"
            description="Only your reputation metrics are updated"
            onClick={() => setSharePublicly(false)}
          />
        </div>

        {/* Name toggle — only relevant if sharing */}
        {sharePublicly && (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Your name on the post
            </p>
            <OptionButton
              active={showName}
              icon={User}
              label="Show my name"
              description="Attribute the outcome to you publicly"
              onClick={() => setShowName(true)}
            />
            <OptionButton
              active={!showName}
              icon={UserX}
              label="Stay anonymous"
              description="Outcome is published without your name"
              onClick={() => setShowName(false)}
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <Button
            variant="primary"
            fullWidth
            onClick={handleConfirm}
          >
            {sharePublicly ? "Share outcome" : "Keep private"}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function OptionButton({
  active,
  icon: Icon,
  label,
  description,
  onClick,
}: {
  active: boolean;
  icon: ElementType;
  label: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-start gap-3 w-full p-3 rounded-[var(--radius-sm)] border text-left transition-all duration-150 cursor-pointer",
        active
          ? "border-[var(--accent)] bg-[var(--accent-subtle)]"
          : "border-[var(--border)] hover:bg-[var(--bg-muted)]"
      )}
    >
      <Icon
        size={16}
        className={cn(
          "flex-shrink-0 mt-0.5",
          active ? "text-[var(--accent-text)]" : "text-[var(--text-muted)]"
        )}
      />
      <div>
        <p
          className={cn(
            "text-sm font-medium",
            active ? "text-[var(--accent-text)]" : "text-[var(--text-primary)]"
          )}
        >
          {label}
        </p>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">{description}</p>
      </div>
      <span
        className={cn(
          "ml-auto flex-shrink-0 w-4 h-4 rounded-full border-2 mt-0.5",
          active
            ? "border-[var(--accent)] bg-[var(--accent)]"
            : "border-[var(--border)]"
        )}
      />
    </button>
  );
}
