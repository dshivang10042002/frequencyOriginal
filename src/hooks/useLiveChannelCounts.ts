import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { freshChannel } from "@/lib/presence";

type LobbyMeta = { user_id: string; channel_id: string };

/**
 * Live "people in the room right now" per public channel, from the shared `lobby` presence topic.
 * Listen-only: it never tracks, so merely browsing Discover doesn't count as being present.
 */
export function useLiveChannelCounts(userId: string | null) {
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!userId) return;
    let disposed = false;
    let channel: RealtimeChannel | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    // Coalesce bursts of join/leave events into one render.
    const rebuild = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (disposed || !channel) return;
        const perChannel = new Map<string, Set<string>>();
        for (const metas of Object.values(channel.presenceState<LobbyMeta>())) {
          for (const m of metas) {
            if (!m.channel_id || !m.user_id) continue;
            if (!perChannel.has(m.channel_id)) perChannel.set(m.channel_id, new Set());
            perChannel.get(m.channel_id)!.add(m.user_id); // unique users, not tabs
          }
        }
        const next: Record<string, number> = {};
        perChannel.forEach((set, id) => (next[id] = set.size));
        setCounts(next);
      }, 250);
    };

    (async () => {
      await supabase.realtime.setAuth();
      if (disposed) return;
      const ch = await freshChannel("lobby", userId);
      if (disposed) {
        void supabase.removeChannel(ch);
        return;
      }
      channel = ch;
      ch.on("presence", { event: "sync" }, rebuild)
        .on("presence", { event: "join" }, rebuild)
        .on("presence", { event: "leave" }, rebuild)
        .subscribe();
    })();

    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      if (channel) void supabase.removeChannel(channel);
      setCounts({});
    };
  }, [userId]);

  return counts;
}
