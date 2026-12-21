/**
 * Filler words and multi-word phrases tracked in self-introduction practice.
 * Ordered longest-first so multi-word phrases (e.g. "so basically") are matched
 * as a single occurrence rather than double-counted with shorter words.
 */
export const FILLER_PHRASES: readonly string[] = [
  "so basically",
  "you know",
  "i mean",
  "basically",
  "actually",
  "like",
  "um",
  "uh",
];

const FILLER_REGEX = new RegExp(
  `\\b(?:${FILLER_PHRASES.map((p) => p.replace(/\s+/g, "\\s+")).join("|")})\\b`,
  "gi"
);

/**
 * Counts words by splitting on whitespace and ignoring empty tokens.
 */
export function computeWordCount(transcript: string): number {
  const trimmed = transcript.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Counts case-insensitive whole-word occurrences of the documented filler words/phrases.
 */
export function computeFillerCount(transcript: string): number {
  if (!transcript.trim()) {
    return 0;
  }
  const matches = transcript.match(FILLER_REGEX);
  return matches ? matches.length : 0;
}

/**
 * Computes words per minute rounded to 1 decimal place.
 * Returns null when durationSec is missing or <= 0.
 */
export function computeWpm(
  wordCount: number,
  durationSec?: number | null
): number | null {
  if (!durationSec || durationSec <= 0) {
    return null;
  }
  return Math.round((wordCount / (durationSec / 60)) * 10) / 10;
}
