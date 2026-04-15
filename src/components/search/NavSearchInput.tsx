"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";

export function NavSearchInput() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep the input value in sync with ?q= when on the search page
  const [value, setValue] = useState(() => {
    if (typeof window === "undefined") return "";
    return "";
  });

  useEffect(() => {
    if (pathname === "/search") {
      setValue(searchParams.get("q") ?? "");
    }
  }, [pathname, searchParams]);

  const handleSubmit = () => {
    const trimmed = value.trim();
    if (trimmed.length >= 2) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSubmit();
    } else if (e.key === "Escape") {
      setValue("");
      inputRef.current?.blur();
    }
  };

  return (
    <div className="relative flex items-center">
      <span className="absolute left-2.5 text-[var(--text-muted)] pointer-events-none">
        <Search size={14} />
      </span>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Search…"
        aria-label="Search Flexing"
        className={cn(
          "h-8 pl-8 pr-3 rounded-[var(--radius-sm)] border bg-[var(--bg-muted)]",
          "text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]",
          "border-[var(--border)] focus:border-[var(--accent)]",
          "outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-opacity-20",
          "transition-all duration-200",
          "w-[200px] focus:w-[280px]"
        )}
      />
    </div>
  );
}
