"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import type { UserProfile } from "@/types";

interface Props {
  profile: UserProfile;
}

export function ProfileSetupModal({ profile }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [form, setForm] = useState({
    handle: profile.handle ?? "",
    bio: profile.bio ?? "",
    avatarUrl: profile.avatarUrl ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markComplete() {
    await fetch("/api/account/complete-onboarding", { method: "POST" });
  }

  async function handleComplete() {
    setSaving(true);
    setError(null);

    try {
      // Save profile fields (keep existing displayName and defaultMode)
      const response = await fetch("/api/account/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: profile.displayName,
          defaultMode: profile.defaultMode,
          handle: form.handle,
          bio: form.bio,
          avatarUrl: form.avatarUrl,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        setError(payload.error ?? "Failed to save profile.");
        return;
      }

      await markComplete();
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleSkip() {
    await markComplete();
    setOpen(false);
    router.refresh();
  }

  return (
    <Modal
      open={open}
      onClose={handleSkip}
      title="Complete your profile"
      description="Add a few details so others can find and recognize you. You can always update these later."
      size="md"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 pb-1">
          <Avatar name={profile.displayName} src={form.avatarUrl || profile.avatarUrl} size="lg" />
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {profile.displayName}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">{profile.email}</p>
          </div>
        </div>

        <Input
          label="Handle"
          value={form.handle}
          onChange={(e) =>
            setForm((c) => ({ ...c, handle: e.target.value.toLowerCase() }))
          }
          hint="Lowercase letters, numbers, and hyphens. e.g. jane-doe"
          placeholder="jane-doe"
        />

        <Input
          label="Avatar URL"
          value={form.avatarUrl}
          onChange={(e) => setForm((c) => ({ ...c, avatarUrl: e.target.value }))}
          placeholder="https://example.com/photo.jpg"
        />

        <Textarea
          label="Bio"
          rows={3}
          value={form.bio}
          onChange={(e) => setForm((c) => ({ ...c, bio: e.target.value }))}
          placeholder="Tell others a bit about yourself..."
        />

        {error ? (
          <p className="text-sm text-[var(--danger)]">{error}</p>
        ) : null}

        <div className="flex gap-3 pt-2">
          <Button loading={saving} onClick={handleComplete} fullWidth>
            Complete setup
          </Button>
          <Button variant="ghost" onClick={handleSkip} disabled={saving}>
            Skip for now
          </Button>
        </div>
      </div>
    </Modal>
  );
}
