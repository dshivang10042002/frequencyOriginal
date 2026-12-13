import type { Database } from "@/integrations/supabase/types";

export type PersonLite = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

export type ConversationSummary =
  Database["public"]["Functions"]["my_conversations"]["Returns"][number];
export type ChatMessageRow = Database["public"]["Tables"]["chat_messages"]["Row"];
export type FriendshipRow = Database["public"]["Tables"]["friendships"]["Row"];

export const MAX_CHAT_LENGTH = 2000;

export function personName(p: PersonLite | null | undefined): string {
  return p?.display_name || p?.username || "Someone";
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "10:42 AM" today, "Yesterday", a weekday within the last week, otherwise "12 Dec". */
export function formatListTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86_400_000);
  if (days <= 0) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { day: "numeric", month: "short" });
}

export function formatBubbleTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** Separator label between days in a chat. */
export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString([], {
    day: "numeric",
    month: "long",
    year: days > 300 ? "numeric" : undefined,
  });
}

export function sameDay(a: string, b: string): boolean {
  return startOfDay(new Date(a)) === startOfDay(new Date(b));
}
