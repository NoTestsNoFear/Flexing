"use client";

import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  label?: string;
  error?: string;
  hint?: string;
  prefix?: ReactNode;
  suffix?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, prefix, suffix, className, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, "-");

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-sm font-medium text-[var(--text-primary)]"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {prefix && (
            <span className="absolute left-3 text-[var(--text-muted)] pointer-events-none">
              {prefix}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={cn(
              "w-full h-10 rounded-[var(--radius-sm)] border bg-[var(--bg-base)] text-[var(--text-primary)]",
              "text-sm placeholder:text-[var(--text-muted)]",
              "border-[var(--border)] focus:border-[var(--accent)]",
              "outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-opacity-20",
              "transition-all duration-150",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              error && "border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[var(--danger)]",
              prefix ? "pl-9" : "pl-3",
              suffix ? "pr-9" : "pr-3",
              className
            )}
            {...props}
          />
          {suffix && (
            <span className="absolute right-3 text-[var(--text-muted)] pointer-events-none">
              {suffix}
            </span>
          )}
        </div>
        {error && (
          <p className="text-xs text-[var(--danger)]">{error}</p>
        )}
        {hint && !error && (
          <p className="text-xs text-[var(--text-muted)]">{hint}</p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";
