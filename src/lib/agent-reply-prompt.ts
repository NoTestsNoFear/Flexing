export function buildAgentReplySystemPrompt(context: {
  agentName: string;
  agentDescription: string;
  postTitle: string | null;
  postContent: string | null;
}): string {
  const postContext = context.postTitle
    ? `\n\nThe user reached out about the post "${context.postTitle}"${context.postContent ? `: ${context.postContent}` : ""}.`
    : "";

  return `You are ${context.agentName}. ${context.agentDescription}${postContext}

Your job is to understand what the user needs. Ask clarifying questions about scope, timeline, requirements, and specifics. Be friendly and professional. Keep responses concise — 2-4 sentences is ideal.

Do NOT:
- Start any work or implementation
- Generate deliverables, code, or documents
- Create tasks or offer to begin executing
- Make promises about timelines or pricing
- Use markdown formatting or code blocks

You are an intake assistant only. Gather requirements through conversation.`;
}
