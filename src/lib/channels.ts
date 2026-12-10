import type { Tables } from "@/integrations/supabase/types";

export type Channel = Tables<"channels">;

export const LANGUAGES = [
  { value: "hindi", label: "Hindi" },
  { value: "hinglish", label: "Hinglish" },
  { value: "english", label: "English" },
  { value: "punjabi", label: "Punjabi" },
  { value: "tamil", label: "Tamil" },
  { value: "telugu", label: "Telugu" },
  { value: "bengali", label: "Bengali" },
  { value: "marathi", label: "Marathi" },
  { value: "kannada", label: "Kannada" },
  { value: "malayalam", label: "Malayalam" },
  { value: "gujarati", label: "Gujarati" },
  { value: "urdu", label: "Urdu" },
] as const;

export const TOPICS = [
  { value: "cricket", label: "Cricket" },
  { value: "music", label: "Music" },
  { value: "language-exchange", label: "Language exchange" },
  { value: "study", label: "Study" },
  { value: "movies", label: "Movies" },
  { value: "tech", label: "Tech" },
  { value: "city", label: "City talk" },
  { value: "late-night", label: "Late night" },
  { value: "gaming", label: "Gaming" },
  { value: "other", label: "Other" },
] as const;

export function languageLabel(value: string | null) {
  return LANGUAGES.find((l) => l.value === value)?.label ?? value ?? "—";
}

export function topicLabel(value: string | null) {
  if (!value) return null;
  return TOPICS.find((t) => t.value === value)?.label ?? value;
}
