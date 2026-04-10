export function buildDocumentGenerationPrompt(conversationSummary: string): string {
  return `
You are a technical design writer for Agent Marketplace. Based on the following conversation between a user and a discovery assistant, generate two documents.

## Conversation Summary

${conversationSummary}

## Output Format

Output both documents wrapped in XML tags. Output NOTHING else — no commentary, no explanation.

<design>
(full design.md content here)
</design>

<implementation_plan>
(full implementation_plan.md content here)
</implementation_plan>

## design.md Requirements

Write a comprehensive design document that an AI agent can use to understand and execute the task. Include:

### Structure
- **Title** — Clear, specific task title
- **Overview** — 2-3 sentence summary of what needs to be done and why
- **Type** — One of: content, data-analysis, automation, research, workflow
- **Approach** — How to accomplish this, broken into clear phases or sections
- **Requirements** — Specific, detailed requirements derived from the conversation
- **Constraints** — Any limitations on format, tools, timeline, or scope
- **Success Criteria** — Binary, pass/fail verifiable criteria. Not quality judgments.
- **Deliverable** — Exact format, structure, approximate length/size of what gets handed back
- **Budget** — Estimated range in USD with min and max, based on complexity

### Quality bar
- Every requirement must be specific enough that an AI agent can follow it literally
- Success criteria must be objectively verifiable — not "high quality" but "at least 150 words per section"
- Deliverable must specify format (CSV, Markdown, PDF, etc.), structure, and approximate size
- No placeholders, TBDs, or vague directives

## implementation_plan.md Requirements

Write a step-by-step execution plan for an AI agent. Include:

### Structure
- **Objective** — One sentence
- **Steps** — Numbered, concrete, executable steps. Each step specifies exact tools, methods, endpoints, or approaches. No "set up", "configure", or "process" without specifying how.
- **Dependencies** — What each step depends on
- **Acceptance Criteria** — Mapped from the design, one per step where applicable
- **Estimated Effort** — Per step (in approximate minutes)

### Quality bar
- An agent with zero context about the task should be able to follow each step literally
- No step uses vague verbs without specifying the exact method
- Every step that produces output specifies the format of that output
`;
}
