import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * supabase.channel(topic) returns the *existing* channel when one with that topic is still
 * registered, and removeChannel() is async. Navigating between pages (or React StrictMode's
 * double effect) can therefore hand back a half-closed channel, and adding `.on()` handlers
 * to it throws. Always wait for any old channel with the same topic to be gone first.
 */
export async function freshChannel(topic: string, userId: string): Promise<RealtimeChannel> {
  const existing = supabase.getChannels().find((c) => c.topic === `realtime:${topic}`);
  if (existing) await supabase.removeChannel(existing);
  return supabase.channel(topic, {
    config: { private: true, presence: { key: userId } },
  });
}

/** Same idea as freshChannel, for non-presence channels (e.g. postgres_changes). */
export async function freshPlainChannel(topic: string): Promise<RealtimeChannel> {
  const existing = supabase.getChannels().find((c) => c.topic === `realtime:${topic}`);
  if (existing) await supabase.removeChannel(existing);
  return supabase.channel(topic);
}
