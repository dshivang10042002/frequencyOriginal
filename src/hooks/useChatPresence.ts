import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { freshChannel } from "@/lib/presence";

type Meta = { typing: boolean; read_at: string | null };
export type PeerState = { typing: boolean; readAt: string | null };

const TYPING_TIMEOUT_MS = 3000;

/**
 * "X is typing…", "online in this chat" and live read receipts for ONE open conversation,
 * carried on a members-only presence topic (typing:<conversation id>).
 */
export function useChatPresence(conversationId: string, userId: string | null) {
  const [peers, setPeers] = useState<Record<string, PeerState>>({});
  const channelRef = useRef<RealtimeChannel | null>(null);
  const readyRef = useRef(false);
  const metaRef = useRef<Meta>({ typing: false, read_at: null });
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!userId) return;
    let disposed = false;

    const rebuild = () => {
      const ch = channelRef.current;
      if (disposed || !ch) return;
      const next: Record<string, PeerState> = {};
      for (const [key, metas] of Object.entries(ch.presenceState<Meta>())) {
        if (key === userId) continue;
        const latest = metas[metas.length - 1];
        next[key] = { typing: !!latest?.typing, readAt: latest?.read_at ?? null };
      }
      setPeers(next);
    };

    void (async () => {
      await supabase.realtime.setAuth();
      if (disposed) return;
      const ch = await freshChannel(`typing:${conversationId}`, userId);
      if (disposed) {
        void supabase.removeChannel(ch);
        return;
      }
      channelRef.current = ch;
      ch.on("presence", { event: "sync" }, rebuild)
        .on("presence", { event: "join" }, rebuild)
        .on("presence", { event: "leave" }, rebuild)
        .subscribe((status) => {
          if (disposed) return;
          if (status === "SUBSCRIBED") {
            readyRef.current = true;
            void ch.track(metaRef.current);
          } else if (status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            readyRef.current = false;
          }
        });
    })();

    return () => {
      disposed = true;
      clearTimeout(timerRef.current);
      readyRef.current = false;
      const ch = channelRef.current;
      channelRef.current = null;
      if (ch) {
        void ch.untrack();
        void supabase.removeChannel(ch);
      }
      setPeers({});
    };
  }, [conversationId, userId]);

  const publish = useCallback(() => {
    if (readyRef.current) void channelRef.current?.track(metaRef.current);
  }, []);

  /** Call on every keystroke; it only publishes when the state flips and clears itself after 3s of silence. */
  const setTyping = useCallback(
    (typing: boolean) => {
      clearTimeout(timerRef.current);
      if (typing) timerRef.current = setTimeout(() => setTyping(false), TYPING_TIMEOUT_MS);
      if (metaRef.current.typing === typing) return;
      metaRef.current = { ...metaRef.current, typing };
      publish();
    },
    [publish],
  );

  const setReadAt = useCallback(
    (iso: string) => {
      metaRef.current = { ...metaRef.current, read_at: iso };
      publish();
    },
    [publish],
  );

  return { peers, setTyping, setReadAt };
}
