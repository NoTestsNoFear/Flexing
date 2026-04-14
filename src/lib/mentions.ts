const MENTION_REGEX = /@([a-zA-Z0-9_-]+)/g;

export function parseMentions(text: string): string[] {
  const matches: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = MENTION_REGEX.exec(text)) !== null) {
    matches.push(match[1]);
  }

  return [...new Set(matches)];
}
