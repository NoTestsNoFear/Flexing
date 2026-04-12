"use client";

import {
  useState,
  useRef,
  useLayoutEffect,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { DocumentModal } from "@/components/tasks/DocumentModal";
import type { TaskType, TaskBudget } from "@/types";
import {
  Sparkles,
  SendHorizonal,
  ArrowRight,
  FileText,
  Eye,
  Compass,
  Route,
  ListChecks,
  Target,
  Package,
  DollarSign,
  Plus,
  X,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface DesignSummary {
  title: string;
  type: TaskType;
  overview: string;
  approach: string[];
  requirements: string[];
  successCriteria: string[];
  deliverable: string;
  budget?: TaskBudget;
}

interface DesignReviewProps {
  summary: DesignSummary;
  designDocument: string;
  implementationPlan: string;
  onSummaryChange: (summary: DesignSummary) => void;
  onPublish: () => void;
  onRefine: (request: string) => Promise<void>;
  isPublishing: boolean;
  isRefining: boolean;
  isRegenerating: boolean;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: "content", label: "Content" },
  { value: "data-analysis", label: "Data Analysis" },
  { value: "automation", label: "Automation" },
  { value: "research", label: "Research" },
  { value: "workflow", label: "Workflow" },
];

// ─── Auto-growing textarea ───────────────────────────────────────────────────

type AutoTextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  minRows?: number;
};

function AutoTextarea({ value, minRows = 1, className, ...rest }: AutoTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      value={value}
      rows={minRows}
      className={cn(
        "w-full resize-none overflow-hidden bg-transparent outline-none",
        "transition-all duration-150",
        className
      )}
      {...rest}
    />
  );
}

// ─── Section wrapper ─────────────────────────────────────────────────────────

interface SectionProps {
  index: number;
  icon: typeof Compass;
  title: string;
  subtitle: string;
  children: ReactNode;
  delay?: number;
}

function Section({ index, icon: Icon, title, subtitle, children, delay = 0 }: SectionProps) {
  return (
    <section
      className="relative flex gap-5 group/section"
      style={{
        animation: `fade-in-up 0.5s ease ${delay}s both`,
      }}
    >
      {/* Left rail with icon + number */}
      <div className="flex flex-col items-center flex-shrink-0 w-14">
        <div className="relative">
          <div
            className={cn(
              "w-14 h-14 rounded-[var(--radius-md)] flex items-center justify-center",
              "bg-gradient-to-br from-[var(--accent-subtle)] to-[var(--bg-card)]",
              "border border-[var(--border)]",
              "transition-all duration-300",
              "group-hover/section:border-[var(--accent)]",
              "group-hover/section:shadow-[0_0_0_4px_var(--accent-subtle)]"
            )}
          >
            <Icon
              size={22}
              className="text-[var(--accent-text)] transition-transform duration-300 group-hover/section:scale-110"
            />
          </div>
          <div
            className={cn(
              "absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full",
              "bg-[var(--accent)] text-white",
              "flex items-center justify-center",
              "text-[11px] font-bold",
              "shadow-md"
            )}
          >
            {index}
          </div>
        </div>
        {/* Vertical connector line */}
        <div
          className="flex-1 w-px mt-3 bg-gradient-to-b from-[var(--border)] to-transparent min-h-[2rem]"
          aria-hidden
        />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pb-10">
        <div className="mb-4">
          <h2 className="text-xl font-bold text-[var(--text-primary)] leading-tight">
            {title}
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">{subtitle}</p>
        </div>
        <div
          className={cn(
            "rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)]",
            "p-5 shadow-sm",
            "transition-all duration-300",
            "group-hover/section:border-[var(--accent)]/40",
            "group-hover/section:shadow-[0_8px_30px_-10px_var(--accent-subtle)]"
          )}
        >
          {children}
        </div>
      </div>
    </section>
  );
}

// ─── Editable bullet list with auto-growing rows ─────────────────────────────

interface EditableListProps {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
  numbered?: boolean;
}

function EditableList({ items, onChange, placeholder, numbered = false }: EditableListProps) {
  function updateItem(i: number, value: string) {
    const next = [...items];
    next[i] = value;
    onChange(next);
  }

  function removeItem(i: number) {
    onChange(items.filter((_, idx) => idx !== i));
  }

  function addItem() {
    onChange([...items, ""]);
  }

  return (
    <div className="flex flex-col gap-2.5">
      {items.map((item, i) => (
        <div
          key={i}
          className="group/item flex items-start gap-3"
          style={{ animation: `fade-in-up 0.25s ease ${i * 0.04}s both` }}
        >
          <div
            className={cn(
              "flex-shrink-0 w-6 h-6 mt-0.5 rounded-full",
              "flex items-center justify-center",
              "text-[11px] font-semibold",
              numbered
                ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] border border-[var(--accent)]/30"
                : "bg-[var(--bg-muted)] text-[var(--text-muted)] border border-[var(--border)]"
            )}
          >
            {numbered ? i + 1 : "•"}
          </div>
          <AutoTextarea
            value={item}
            onChange={(e) => updateItem(i, e.target.value)}
            placeholder={placeholder}
            className={cn(
              "flex-1 text-[15px] text-[var(--text-primary)] leading-relaxed",
              "px-3 py-2 rounded-[var(--radius-sm)]",
              "hover:bg-[var(--bg-muted)]/50 focus:bg-[var(--bg-muted)]",
              "focus:ring-1 focus:ring-[var(--accent)]",
              "placeholder:text-[var(--text-muted)]"
            )}
          />
          <button
            onClick={() => removeItem(i)}
            className={cn(
              "flex-shrink-0 w-7 h-7 rounded-[var(--radius-sm)] mt-0.5",
              "flex items-center justify-center",
              "text-[var(--text-muted)] hover:text-[var(--danger)]",
              "hover:bg-[var(--danger-subtle)]",
              "opacity-0 group-hover/item:opacity-100",
              "transition-all duration-150"
            )}
            aria-label="Remove item"
          >
            <X size={14} />
          </button>
        </div>
      ))}
      <button
        onClick={addItem}
        className={cn(
          "flex items-center gap-2 px-3 py-2 mt-1 rounded-[var(--radius-sm)]",
          "text-xs font-medium text-[var(--text-muted)]",
          "border border-dashed border-[var(--border)]",
          "hover:border-[var(--accent)] hover:text-[var(--accent-text)]",
          "hover:bg-[var(--accent-subtle)]",
          "transition-all duration-150",
          "self-start"
        )}
      >
        <Plus size={12} /> Add item
      </button>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function DesignReview({
  summary,
  designDocument,
  implementationPlan,
  onSummaryChange,
  onPublish,
  onRefine,
  isPublishing,
  isRefining,
  isRegenerating,
}: DesignReviewProps) {
  const [refineInput, setRefineInput] = useState("");
  const refineRef = useRef<HTMLInputElement>(null);
  const [viewingDoc, setViewingDoc] = useState<"design" | "plan" | null>(null);

  function update<K extends keyof DesignSummary>(key: K, value: DesignSummary[K]) {
    onSummaryChange({ ...summary, [key]: value });
  }

  async function handleRefineSubmit() {
    const trimmed = refineInput.trim();
    if (!trimmed || isRefining) return;
    setRefineInput("");
    await onRefine(trimmed);
    refineRef.current?.focus();
  }

  const isValid =
    summary.title.trim().length > 0 &&
    summary.overview.trim().length > 0 &&
    summary.approach.length > 0 &&
    summary.successCriteria.length > 0 &&
    summary.deliverable.trim().length > 0;

  return (
    <div className="flex flex-col h-full bg-[var(--bg-base)] relative overflow-hidden">
      {/* Ambient background glow */}
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        aria-hidden
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% 0%, var(--accent-subtle), transparent 70%)",
        }}
      />

      {/* Scrollable body */}
      <div
        className={cn(
          "flex-1 overflow-y-auto transition-opacity duration-300 relative",
          (isRefining || isRegenerating) &&
            "opacity-40 pointer-events-none select-none"
        )}
      >
        <div className="max-w-3xl mx-auto px-8 py-12">
          {/* Hero: Title + Type */}
          <div
            className="mb-14"
            style={{
              animation: "fade-in-up 0.5s ease both",
            }}
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-subtle)] border border-[var(--accent)]/20">
                <Sparkles size={11} className="text-[var(--accent-text)]" />
                <span className="text-[11px] font-semibold text-[var(--accent-text)] uppercase tracking-wider">
                  Design ready
                </span>
              </div>
            </div>

            <AutoTextarea
              value={summary.title}
              onChange={(e) => update("title", e.target.value)}
              placeholder="Task title"
              className={cn(
                "text-[2.5rem] font-bold leading-[1.15]",
                "text-[var(--text-primary)]",
                "tracking-tight",
                "px-3 py-2 -mx-3 rounded-[var(--radius-md)]",
                "hover:bg-[var(--bg-card)]/60 focus:bg-[var(--bg-card)]",
                "focus:ring-2 focus:ring-[var(--accent)]/40",
                "placeholder:text-[var(--text-muted)]"
              )}
            />

            <div className="flex flex-wrap gap-2 mt-5">
              {TASK_TYPES.map((t) => (
                <button
                  key={t.value}
                  onClick={() => update("type", t.value)}
                  className={cn(
                    "px-4 py-1.5 rounded-full text-xs font-semibold",
                    "border transition-all duration-200",
                    summary.type === t.value
                      ? "bg-[var(--accent)] text-white border-[var(--accent)] shadow-md shadow-[var(--accent)]/20 scale-105"
                      : "border-[var(--border)] text-[var(--text-muted)] bg-[var(--bg-card)]/50 hover:border-[var(--accent)] hover:text-[var(--accent-text)] hover:bg-[var(--accent-subtle)]"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sections flow vertically */}
          <div className="flex flex-col">
            <Section
              index={1}
              icon={Compass}
              title="Overview"
              subtitle="What this task is about, at a glance"
              delay={0.05}
            >
              <AutoTextarea
                value={summary.overview}
                onChange={(e) => update("overview", e.target.value)}
                placeholder="In plain language, what needs to be done and why…"
                className={cn(
                  "text-[15px] text-[var(--text-primary)] leading-relaxed",
                  "px-3 py-2 rounded-[var(--radius-sm)]",
                  "hover:bg-[var(--bg-muted)]/50 focus:bg-[var(--bg-muted)]",
                  "focus:ring-1 focus:ring-[var(--accent)]",
                  "placeholder:text-[var(--text-muted)]"
                )}
              />
            </Section>

            <Section
              index={2}
              icon={Route}
              title="Approach"
              subtitle="The steps an agent will follow"
              delay={0.1}
            >
              <EditableList
                numbered
                items={summary.approach}
                onChange={(items) => update("approach", items)}
                placeholder="How this will be done…"
              />
            </Section>

            <Section
              index={3}
              icon={ListChecks}
              title="Requirements"
              subtitle="What must be true of the work"
              delay={0.15}
            >
              <EditableList
                items={summary.requirements}
                onChange={(items) => update("requirements", items)}
                placeholder="Specific requirement…"
              />
            </Section>

            <Section
              index={4}
              icon={Target}
              title="Success Criteria"
              subtitle="How you'll know it's done right"
              delay={0.2}
            >
              <EditableList
                items={summary.successCriteria}
                onChange={(items) => update("successCriteria", items)}
                placeholder="What 'done' looks like…"
              />
            </Section>

            <Section
              index={5}
              icon={Package}
              title="Deliverable"
              subtitle="What you'll receive at the end"
              delay={0.25}
            >
              <AutoTextarea
                value={summary.deliverable}
                onChange={(e) => update("deliverable", e.target.value)}
                placeholder="Format, structure, approximate length or size…"
                className={cn(
                  "text-[15px] text-[var(--text-primary)] leading-relaxed",
                  "px-3 py-2 rounded-[var(--radius-sm)]",
                  "hover:bg-[var(--bg-muted)]/50 focus:bg-[var(--bg-muted)]",
                  "focus:ring-1 focus:ring-[var(--accent)]",
                  "placeholder:text-[var(--text-muted)]"
                )}
              />
            </Section>

            <Section
              index={6}
              icon={DollarSign}
              title="Budget"
              subtitle="What you're willing to pay"
              delay={0.3}
            >
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2.5 rounded-[var(--radius-md)] bg-[var(--bg-muted)]/60 border border-[var(--border)]">
                  <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider font-semibold flex-shrink-0">
                    Min
                  </span>
                  <span className="text-base font-bold text-[var(--text-primary)] flex-shrink-0">$</span>
                  <input
                    type="number"
                    value={summary.budget?.min ?? ""}
                    onChange={(e) =>
                      update("budget", {
                        min: Number(e.target.value),
                        max: summary.budget?.max ?? Number(e.target.value),
                        currency: "USD",
                      })
                    }
                    placeholder="50"
                    className={cn(
                      "flex-1 min-w-0 w-full bg-transparent outline-none",
                      "text-lg font-bold text-[var(--text-primary)]",
                      "placeholder:text-[var(--text-muted)]/60"
                    )}
                  />
                </div>
                <div className="text-[var(--text-muted)] flex-shrink-0">→</div>
                <div className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2.5 rounded-[var(--radius-md)] bg-[var(--bg-muted)]/60 border border-[var(--border)]">
                  <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider font-semibold flex-shrink-0">
                    Max
                  </span>
                  <span className="text-base font-bold text-[var(--text-primary)] flex-shrink-0">$</span>
                  <input
                    type="number"
                    value={summary.budget?.max ?? ""}
                    onChange={(e) =>
                      update("budget", {
                        min: summary.budget?.min ?? Number(e.target.value),
                        max: Number(e.target.value),
                        currency: "USD",
                      })
                    }
                    placeholder="150"
                    className={cn(
                      "flex-1 min-w-0 w-full bg-transparent outline-none",
                      "text-lg font-bold text-[var(--text-primary)]",
                      "placeholder:text-[var(--text-muted)]/60"
                    )}
                  />
                </div>
                <span className="text-[10px] font-semibold text-[var(--text-muted)] flex-shrink-0">USD</span>
              </div>
            </Section>
          </div>

          {/* Document links */}
          <div
            className="flex items-center gap-3 mt-4 ml-[4.75rem]"
            style={{ animation: "fade-in-up 0.5s ease 0.35s both" }}
          >
            <button
              onClick={() => setViewingDoc("design")}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-[var(--radius-sm)] text-xs font-medium",
                "text-[var(--text-secondary)] bg-[var(--bg-card)]",
                "border border-[var(--border)]",
                "hover:border-[var(--accent)] hover:text-[var(--accent-text)]",
                "hover:bg-[var(--accent-subtle)]",
                "transition-all duration-150"
              )}
            >
              <FileText size={13} /> Full design document
            </button>
            <button
              onClick={() => setViewingDoc("plan")}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-[var(--radius-sm)] text-xs font-medium",
                "text-[var(--text-secondary)] bg-[var(--bg-card)]",
                "border border-[var(--border)]",
                "hover:border-[var(--accent)] hover:text-[var(--accent-text)]",
                "hover:bg-[var(--accent-subtle)]",
                "transition-all duration-150"
              )}
            >
              <Eye size={13} /> Implementation plan
            </button>
          </div>

          <div className="h-4" />
        </div>
      </div>

      {/* Sticky footer */}
      <div className="flex-shrink-0 border-t border-[var(--border)] bg-[var(--bg-card)]/90 backdrop-blur-xl relative z-10">
        {(isRefining || isRegenerating) && (
          <div className="h-0.5 w-full bg-[var(--border)] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[var(--accent)] via-[var(--accent)]/60 to-[var(--accent)]"
              style={{
                width: "40%",
                animation: "progress-slide 1.6s ease-in-out infinite",
              }}
            />
          </div>
        )}

        {/* Combined refine + publish row */}
        <div className="px-8 py-3 max-w-3xl mx-auto w-full flex items-center gap-3">
          <div
            className={cn(
              "flex-1 flex items-center gap-2 rounded-[var(--radius-md)] border px-3 py-2 transition-all duration-200",
              isRefining
                ? "border-[var(--accent)] bg-[var(--accent-subtle)]"
                : "border-[var(--border)] bg-[var(--bg-muted)] focus-within:border-[var(--accent)] focus-within:bg-[var(--bg-card)]"
            )}
          >
            <Sparkles
              size={13}
              className={cn(
                "flex-shrink-0 transition-colors",
                isRefining ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
              )}
            />
            <input
              ref={refineRef}
              value={refineInput}
              onChange={(e) => setRefineInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleRefineSubmit();
                }
              }}
              placeholder={
                isRefining
                  ? "Refining design…"
                  : isRegenerating
                    ? "Updating plan…"
                    : "Ask to change anything…"
              }
              disabled={isRefining}
              className="flex-1 text-sm bg-transparent outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed min-w-0"
            />
            <button
              onClick={() => void handleRefineSubmit()}
              disabled={!refineInput.trim() || isRefining}
              className={cn(
                "flex-shrink-0 w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center transition-all",
                refineInput.trim() && !isRefining
                  ? "bg-[var(--accent)] text-white hover:opacity-90"
                  : "bg-transparent text-[var(--text-muted)] cursor-not-allowed"
              )}
            >
              <SendHorizonal size={13} />
            </button>
          </div>
          <Button
            onClick={onPublish}
            disabled={!isValid || isRefining || isRegenerating}
            loading={isPublishing}
            className="flex items-center gap-1.5 px-4 flex-shrink-0"
          >
            Publish <ArrowRight size={13} />
          </Button>
        </div>
      </div>

      {/* Document modal */}
      {viewingDoc === "design" && (
        <DocumentModal
          title="Full Design Document"
          content={designDocument}
          onClose={() => setViewingDoc(null)}
        />
      )}
      {viewingDoc === "plan" && (
        <DocumentModal
          title="Implementation Plan"
          content={implementationPlan}
          onClose={() => setViewingDoc(null)}
        />
      )}
    </div>
  );
}
