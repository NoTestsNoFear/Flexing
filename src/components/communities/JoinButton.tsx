"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

interface Props {
  slug: string;
  isMember: boolean;
}

export function JoinButton({ slug, isMember: initialMember }: Props) {
  const [member, setMember] = useState(initialMember);
  const [loading, setLoading] = useState(false);

  async function toggle() {
    setLoading(true);
    try {
      const res = await fetch(`/api/communities/${encodeURIComponent(slug)}/join`, {
        method: member ? "DELETE" : "POST",
      });
      if (res.status === 401) {
        window.location.href = "/auth/sign-in";
        return;
      }
      if (res.ok || res.status === 409) {
        setMember(!member);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      size="sm"
      variant={member ? "secondary" : "primary"}
      disabled={loading}
      onClick={toggle}
    >
      {loading ? "..." : member ? "Joined" : "Join"}
    </Button>
  );
}
