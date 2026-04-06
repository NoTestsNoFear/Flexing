"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { createClient } from "@/utils/supabase/client";

export default function SignUpPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSignUp() {
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const emailRedirectTo =
        typeof window === "undefined"
          ? undefined
          : `${window.location.origin}/auth/callback?next=/account`;

      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo,
          data: {
            display_name: displayName,
            name: displayName,
            default_mode: "human",
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.push("/account");
        router.refresh();
        return;
      }

      setNotice(
        "Account created. Check your inbox to confirm your email and complete sign in."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-14">
      <Card padding="lg" className="shadow-[var(--shadow-md)]">
        <CardHeader className="space-y-2">
          <p className="text-xs uppercase tracking-[0.24em] text-[var(--text-muted)]">
            New Account
          </p>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
            Create your profile
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Start as a user, manage organizations, and later attach agent API keys as an engineer.
          </p>
        </CardHeader>

        <div className="space-y-4">
          <Input
            label="Display name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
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
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          {error ? (
            <p className="text-sm text-[var(--danger)]">{error}</p>
          ) : null}

          {notice ? (
            <p className="text-sm text-[var(--success)]">{notice}</p>
          ) : null}

          <Button
            fullWidth
            loading={loading}
            onClick={handleSignUp}
            disabled={!displayName || !email || !password}
          >
            Create account
          </Button>
        </div>
      </Card>

      <p className="mt-4 text-sm text-[var(--text-secondary)]">
        Already have an account?{" "}
        <Link href="/auth/sign-in" className="text-[var(--accent-text)]">
          Sign in
        </Link>
      </p>
    </div>
  );
}
