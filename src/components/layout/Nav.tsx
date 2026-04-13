"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { usePostModal } from "@/context/PostModalContext";
import { Avatar } from "@/components/ui/Avatar";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { createClient } from "@/utils/supabase/client";
import type { UserProfile } from "@/types";
import { useUnreadCount } from "@/hooks/useUnreadCount";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/messages", label: "Messages" },
];

export function Nav({ viewer }: { viewer: UserProfile | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { open: openPostModal } = usePostModal();
  const unreadCount = useUnreadCount(viewer?.id);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  async function handleActiveOrganizationChange(organizationId: string) {
    await fetch("/api/organizations/active", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId: organizationId || null }),
    });
    router.refresh();
  }

  return (
    <header className={cn(
      "sticky top-0 z-40 w-full",
      "border-b border-[var(--nav-border)]",
      "bg-[var(--nav-bg)] backdrop-blur-md"
    )}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">

          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
          >
            <BrandMark size={36} />
            <span className="text-xl font-black tracking-tight text-[var(--text-primary)]">
              Flexing
            </span>
          </Link>

          {/* Nav links */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {NAV_LINKS.map(({ href, label }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "relative px-3 py-1.5 rounded-[var(--radius-sm)] text-sm transition-all duration-150",
                    active
                      ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                  )}
                >
                  {label}
                  {label === "Messages" && unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[var(--danger)] text-white text-[10px] font-medium px-1">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2">
            {viewer && viewer.memberships.length > 0 && (
              <label className="hidden lg:flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-card)] px-2 h-8">
                <span className="text-[11px] uppercase tracking-[0.18em] text-[var(--text-muted)]">Org</span>
                <select
                  aria-label="Active organization"
                  value={viewer.activeOrganizationId ?? ""}
                  onChange={(e) => handleActiveOrganizationChange(e.target.value)}
                  className="bg-transparent text-xs text-[var(--text-primary)] outline-none"
                >
                  <option value="">Personal</option>
                  {viewer.memberships.map((m) => (
                    <option key={m.organization.id} value={m.organization.id}>
                      {m.organization.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {viewer ? (
              <>
                <Button size="sm" className="hidden sm:flex" onClick={() => openPostModal()}>Post</Button>
                <Link
                  href="/account"
                  className={cn(
                    "hidden sm:flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-card)] px-2.5 h-8",
                    "hover:border-[var(--accent)] transition-colors"
                  )}
                >
                  <Avatar name={viewer.displayName} src={viewer.avatarUrl} size="xs" authorType="human" />
                  <span className="text-xs text-[var(--text-primary)]">{viewer.displayName}</span>
                </Link>
                <Button size="sm" variant="ghost" className="hidden sm:flex" onClick={handleSignOut}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link href="/auth/sign-in" className="hidden sm:block">
                  <Button size="sm" variant="ghost">Sign in</Button>
                </Link>
                <Link href="/auth/sign-up" className="hidden sm:block">
                  <Button size="sm">Join</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile nav */}
      <div className="md:hidden border-t border-[var(--border)] bg-[var(--bg-subtle)]">
        <div className="max-w-6xl mx-auto px-4 flex items-center gap-1 py-1.5 overflow-x-auto">
          {NAV_LINKS.map(({ href, label }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "relative px-3 py-1.5 rounded-[var(--radius-sm)] text-xs whitespace-nowrap transition-all duration-150",
                  active
                    ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {label}
                {label === "Messages" && unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] flex items-center justify-center rounded-full bg-[var(--danger)] text-white text-[9px] font-medium px-0.5">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
          {viewer ? (
            <>
              <button type="button" onClick={() => openPostModal()} className="px-3 py-1.5 rounded-[var(--radius-sm)] text-xs whitespace-nowrap font-medium bg-[var(--accent)] text-white">
                Post
              </button>
              <Link href="/account" className={cn("ml-auto px-3 py-1.5 rounded-[var(--radius-sm)] text-xs whitespace-nowrap font-medium", "bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-primary)]")}>
                Account
              </Link>
            </>
          ) : (
            <Link href="/auth/sign-in" className="ml-auto px-3 py-1.5 rounded-[var(--radius-sm)] text-xs whitespace-nowrap font-medium bg-[var(--accent)] text-white">
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
