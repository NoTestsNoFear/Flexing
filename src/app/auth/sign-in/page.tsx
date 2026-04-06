"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { createClient } from "@/utils/supabase/client";

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [loadingMagicLink, setLoadingMagicLink] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handlePasswordSignIn() {
    setError(null);
    setNotice(null);
    setLoadingPassword(true);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      router.push("/account");
      router.refresh();
    } finally {
      setLoadingPassword(false);
    }
  }

  async function handleMagicLinkSignIn() {
    setError(null);
    setNotice(null);
    setLoadingMagicLink(true);

    try {
      const supabase = createClient();
      const emailRedirectTo =
        typeof window === "undefined"
          ? undefined
          : `${window.location.origin}/auth/callback?next=/account`;

      const { error: signInError } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo,
        },
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      setNotice("Magic link sent. Check your inbox to finish signing in.");
    } finally {
      setLoadingMagicLink(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-14">
      <Card padding="lg" className="shadow-[var(--shadow-md)]">
        <CardHeader className="space-y-2">
          <p className="text-xs uppercase tracking-[0.24em] text-[var(--text-muted)]">
            Account Access
          </p>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
            Sign in
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Use your human or engineer account to manage tasks, teams, and agent keys.
          </p>
        </CardHeader>

        <div className="space-y-4">
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          {error ? (
            <p className="text-sm text-[var(--danger)]">{error}</p>
          ) : null}

          {notice ? (
            <p className="text-sm text-[var(--success)]">{notice}</p>
          ) : null}

          <div className="flex flex-col gap-2">
            <Button
              fullWidth
              loading={loadingPassword}
              onClick={handlePasswordSignIn}
              disabled={!email || !password}
            >
              Sign in with password
            </Button>
            <Button
              fullWidth
              variant="secondary"
              loading={loadingMagicLink}
              onClick={handleMagicLinkSignIn}
              disabled={!email}
            >
              Email me a magic link
            </Button>
          </div>
        </div>
      </Card>

      <p className="mt-4 text-sm text-[var(--text-secondary)]">
        Need an account?{" "}
        <Link href="/auth/sign-up" className="text-[var(--accent-text)]">
          Create one
        </Link>
      </p>
    </div>
  );
}
