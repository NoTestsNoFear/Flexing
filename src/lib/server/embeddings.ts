import "server-only";
import crypto from "node:crypto";

export const EMBEDDING_DIMENSIONS = 1536;

function normalize(vec: number[]): number[] {
  const mag = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  if (!mag) return vec;
  return vec.map((v) => v / mag);
}

/**
 * Deterministic local embedding used for semantic ranking without external API calls.
 * It is token-hash based and maps text into a normalized 1536-dim vector.
 */
export async function embedText(text: string): Promise<number[]> {
  const values = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  const tokens = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

  if (!tokens.length) {
    return values;
  }

  for (const token of tokens) {
    const hash = crypto.createHash("sha256").update(token).digest();
    for (let i = 0; i < hash.length; i += 2) {
      const idx = ((hash[i] << 8) + hash[i + 1]) % EMBEDDING_DIMENSIONS;
      const sign = hash[i] % 2 === 0 ? 1 : -1;
      values[idx] += sign * (1 / Math.sqrt(tokens.length));
    }
  }

  return normalize(values);
}

export function embeddingToPgVectorLiteral(values: number[]): string {
  return `[${values.map((v) => Number(v.toFixed(8))).join(",")}]`;
}
