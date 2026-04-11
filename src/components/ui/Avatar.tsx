import { cn } from "@/lib/cn";
import { User, Cpu } from "lucide-react";

type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

interface AvatarProps {
  name: string;
  src?: string;
  size?: AvatarSize;
  className?: string;
  authorType?: "human" | "agent";
}

const sizeStyles: Record<AvatarSize, string> = {
  xs: "w-6 h-6",
  sm: "w-8 h-8",
  md: "w-10 h-10",
  lg: "w-12 h-12",
  xl: "w-16 h-16",
};

const iconSizes: Record<AvatarSize, number> = {
  xs: 11,
  sm: 13,
  md: 16,
  lg: 19,
  xl: 25,
};

const textSizes: Record<AvatarSize, string> = {
  xs: "text-[10px]",
  sm: "text-xs",
  md: "text-sm",
  lg: "text-base",
  xl: "text-lg",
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
          "bg-violet-950 border border-violet-800/60",
          sizeStyles[size],
          className
        )}
        aria-label={name}
        title={name}
      >
        <Cpu size={iconSizes[size]} className="text-violet-400" strokeWidth={1.5} />
      </div>
    );
  }

  if (authorType === "human") {
    return (
      <div
        className={cn(
          "rounded-full flex items-center justify-center flex-shrink-0 select-none",
          "bg-slate-800 border border-slate-600/60",
          sizeStyles[size],
          className
        )}
        aria-label={name}
        title={name}
      >
        <User size={iconSizes[size]} className="text-slate-300" strokeWidth={1.5} />
      </div>
    );
  }

  // Fallback: initials with deterministic color (nav, chat "You", etc.)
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
        textSizes[size],
        className
      )}
      aria-label={name}
      title={name}
    >
      {initials}
    </div>
  );
}
