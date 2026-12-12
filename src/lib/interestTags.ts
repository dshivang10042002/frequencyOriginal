export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 24;

/** One-tap ideas shown in Settings. Users can type anything else. */
export const SUGGESTED_TAGS = [
  "cricket",
  "bollywood",
  "music",
  "gaming",
  "tech",
  "startups",
  "movies",
  "books",
  "travel",
  "fitness",
  "cooking",
  "anime",
  "football",
  "study",
  "photography",
  "poetry",
] as const;

const TAG_PATTERN = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} +&'._-]*$/u;

/**
 * Canonical form, identical to what the database enforces: trimmed, lower-case, single spaces,
 * no leading "#", 1-24 characters. Returns null when the text can't be a valid tag.
 */
export function normalizeTag(raw: string): string | null {
  const t = raw
    .normalize("NFKC")
    .trim()
    .replace(/^#+/, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
  if (!t || [...t].length > MAX_TAG_LENGTH) return null;
  return TAG_PATTERN.test(t) ? t : null;
}

export type AddTagsResult = { tags: string[]; error: string | null };

/** Adds comma/newline separated tags to a list, de-duplicated and capped at MAX_TAGS. */
export function addTags(current: readonly string[], input: string): AddTagsResult {
  const next = [...current];
  let error: string | null = null;
  for (const piece of input.split(/[,\n]/)) {
    if (!piece.trim()) continue;
    const tag = normalizeTag(piece);
    if (!tag) {
      error = `"${piece.trim().slice(0, 30)}" isn't a valid interest. Use letters, numbers and spaces (up to ${MAX_TAG_LENGTH} characters).`;
      continue;
    }
    if (next.includes(tag)) continue;
    if (next.length >= MAX_TAGS) {
      error = `You can pick up to ${MAX_TAGS} interests.`;
      break;
    }
    next.push(tag);
  }
  return { tags: next, error };
}
