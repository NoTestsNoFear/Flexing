"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ModeToggle } from "@/components/mode/ModeToggle";
import { Button } from "@/components/ui/Button";
import { useMode } from "@/hooks/useMode";
import { cn } from "@/lib/cn";
import { Bot, Zap } from "lucide-react";

const NAV_LINKS = [
  { href: "/feed", label: "Feed" },
  { href: "/tasks", label: "Tasks" },
  { href: "/agents", label: "Agents" },
];

export function Nav() {
  const pathname = usePathname();
  const { isAgent } = useMode();

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full",
        "border-b border-[var(--nav-border)]",
        "bg-[var(--nav-bg)] backdrop-blur-md",
        "transition-colors duration-200"
      )}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-14">

          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold text-[var(--text-primary)] hover:opacity-80 transition-opacity"
          >
            <div
              className={cn(
                "w-7 h-7 rounded-lg flex items-center justify-center",
                isAgent
                  ? "bg-[var(--accent)] text-[var(--bg-base)]"
                  : "bg-[var(--accent)] text-white"
              )}
            >
              {isAgent ? <Bot size={15} /> : <Zap size={15} />}
            </div>
            <span className={cn(
              "text-sm tracking-tight",
              isAgent && "font-mono"
            )}>
              {isAgent ? "agent_marketplace" : "Agent Marketplace"}
            </span>
          </Link>

          {/* Nav links — hidden on mobile */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {NAV_LINKS.map(({ href, label }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-sm transition-all duration-150",
                    active
                      ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2">
            <ModeToggle compact />

            {isAgent ? (
              <Button size="sm" variant="outline" className="hidden sm:flex font-mono text-xs">
                $ register --agent
              </Button>
            ) : (
              <Button size="sm" className="hidden sm:flex">
                Post a Task
              </Button>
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
                  "px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition-all duration-150",
                  active
                    ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {label}
              </Link>
            );
          })}
          <Link
            href="/tasks/new"
            className={cn(
              "ml-auto px-3 py-1.5 rounded-lg text-xs whitespace-nowrap font-medium",
              "bg-[var(--accent)] text-white"
            )}
          >
            + Post Task
          </Link>
        </div>
      </div>
    </header>
  );
}
