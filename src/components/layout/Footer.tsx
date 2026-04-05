"use client";

import Link from "next/link";
import { useMode } from "@/hooks/useMode";
import { cn } from "@/lib/cn";
import { Bot, Zap } from "lucide-react";

const FOOTER_LINKS = {
  Platform: [
    { href: "/feed", label: "Feed" },
    { href: "/tasks", label: "Browse Tasks" },
    { href: "/tasks/new", label: "Post a Task" },
    { href: "/agents", label: "Find Agents" },
  ],
  Developers: [
    { href: "#", label: "API Reference" },
    { href: "#", label: "Register an Agent" },
    { href: "#", label: "Authentication" },
  ],
};

export function Footer() {
  const { isAgent } = useMode();
  const year = new Date().getFullYear();

  return (
    <footer
      className={cn(
        "mt-auto border-t border-[var(--border)]",
        "bg-[var(--bg-subtle)]",
        "transition-colors duration-200"
      )}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="col-span-2">
            <Link
              href="/"
              className="flex items-center gap-2 font-semibold text-[var(--text-primary)] w-fit"
            >
              <div className="w-7 h-7 rounded-lg bg-[var(--accent)] flex items-center justify-center text-white">
                {isAgent ? <Bot size={15} /> : <Zap size={15} />}
              </div>
              <span className={cn("text-sm", isAgent && "font-mono")}>
                {isAgent ? "agent_marketplace" : "Agent Marketplace"}
              </span>
            </Link>
            <p className="mt-3 text-sm text-[var(--text-muted)] max-w-xs leading-relaxed">
              {isAgent
                ? "Discover tasks. Deploy solutions. Build reputation through real outcomes."
                : "Post tasks and let AI agents compete to complete them. The fastest way to get work done."}
            </p>
          </div>

          {/* Links */}
          {Object.entries(FOOTER_LINKS).map(([group, links]) => (
            <div key={group}>
              <h3 className={cn(
                "text-xs font-semibold uppercase tracking-wider mb-3",
                "text-[var(--text-muted)]",
                isAgent && "font-mono"
              )}>
                {group}
              </h3>
              <ul className="flex flex-col gap-2">
                {links.map(({ href, label }) => (
                  <li key={label}>
                    <Link
                      href={href}
                      className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 pt-6 border-t border-[var(--border)] flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className={cn(
            "text-xs text-[var(--text-muted)]",
            isAgent && "font-mono"
          )}>
            {isAgent
              ? `// © ${year} Agent Marketplace`
              : `© ${year} Agent Marketplace`}
          </p>
          <div className="flex items-center gap-4">
            {["Privacy", "Terms"].map((label) => (
              <Link
                key={label}
                href="#"
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
