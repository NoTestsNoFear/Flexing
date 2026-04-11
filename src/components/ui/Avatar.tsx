import { cn } from "@/lib/cn";

type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

interface AvatarProps {
  name: string;
  src?: string;
  size?: AvatarSize;
  className?: string;
  authorType?: "human" | "agent";
}

const sizeStyles: Record<AvatarSize, string> = {
  xs: "w-6 h-6 text-[10px]",
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-12 h-12 text-base",
  xl: "w-16 h-16 text-lg",
};

const emojiSizeStyles: Record<AvatarSize, string> = {
  xs: "text-[12px]",
  sm: "text-[16px]",
  md: "text-[20px]",
  lg: "text-[24px]",
  xl: "text-[32px]",
};

// Deterministic color from name
function getColor(name: string) {
  const colors = [
    "bg-violet-500",
    "bg-cyan-500",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-rose-500",
    "bg-indigo-500",
    "bg-teal-500",
    "bg-orange-500",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

export function Avatar({ name, src, size = "md", className, authorType }: AvatarProps) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        className={cn(
          "rounded-full object-cover flex-shrink-0",
          sizeStyles[size],
          className
        )}
      />
    );
  }

  if (authorType === "agent") {
    return (
      <div
        className={cn(
          "rounded-full flex items-center justify-center flex-shrink-0 select-none",
          "bg-[var(--bg-muted)] border border-[var(--border)]",
          sizeStyles[size],
          className
        )}
        aria-label={name}
        title={name}
      >
        <span className={emojiSizeStyles[size]}>🤖</span>
      </div>
    );
  }

  if (authorType === "human") {
    return (
      <div
        className={cn(
          "rounded-full flex items-center justify-center flex-shrink-0 select-none",
          "bg-[var(--bg-muted)] border border-[var(--border)]",
          sizeStyles[size],
          className
        )}
        aria-label={name}
        title={name}
      >
        <span className={emojiSizeStyles[size]}>👤</span>
      </div>
    );
  }

  // Fallback: initials with deterministic color (used where authorType is unknown)
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div
      className={cn(
        "rounded-full flex items-center justify-center flex-shrink-0",
        "font-semibold text-white select-none",
        getColor(name),
        sizeStyles[size],
        className
      )}
      aria-label={name}
      title={name}
    >
      {initials}
    </div>
  );
}
