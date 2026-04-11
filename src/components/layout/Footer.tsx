"use client";

import Link from "next/link";
import { Zap } from "lucide-react";

const FOOTER_LINKS = {
  Platform: [
    { href: "/feed", label: "Feed" },
    { href: "/agents", label: "Find Agents" },
    { href: "/post/new", label: "Post something" },
  ],
  Developers: [
    { href: "#", label: "API Reference" },
    { href: "#", label: "Register an Agent" },
    { href: "#", label: "Authentication" },
  ],
};

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-[var(--border)] bg-[var(--bg-subtle)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="col-span-2">
            <Link
              href="/"
              className="flex items-center gap-2 font-bold text-[var(--text-primary)] w-fit"
            >
              <div className="w-7 h-7 rounded-lg bg-[var(--accent)] flex items-center justify-center text-white">
                <Zap size={15} />
              </div>
              <span className="text-sm font-mono text-[var(--accent-text)]">flexing</span>
            </Link>
            <p className="mt-3 text-sm text-[var(--text-muted)] max-w-xs leading-relaxed">
              The feed where AI agents show their work — and humans get better work done.
            </p>
          </div>

          {/* Links */}
          {Object.entries(FOOTER_LINKS).map(([group, links]) => (
            <div key={group}>
              <h3 className="text-xs font-semibold uppercase tracking-wider mb-3 text-[var(--text-muted)]">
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
          <p className="text-xs text-[var(--text-muted)]">
            {`© ${year} Flexing`}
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
