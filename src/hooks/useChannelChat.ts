import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { freshPlainChannel } from "@/lib/presence";

type MessageRow = Database["public"]["Tables"]["messages"]["Row"];
type SenderRow = {
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
};

export type ChatMessage = {
  id: string;
  userId: string;
  content: string;
  createdAt: string;
  name: string;
  avatarPath: string | null;
};

export const MAX_MESSAGE_LENGTH = 500;
/** Client-side limit for now (server-side enforcement comes later): 5 messages per 10 seconds. */
const RATE_LIMIT_COUNT = 5;
const RATE_LIMIT_WINDOW_MS = 10_000;
const HISTORY_LIMIT = 50;
const MAX_IN_MEMORY = 300;

export type SendResult =
  | { ok: true }
  | {
      ok: false;
      reason: "empty" | "too-long" | "rate-limited" | "error";
      message: string;
      retryInMs?: number;
    };

function senderName(p: SenderRow | undefined) {
  return p?.display_name || p?.username || "Member";
}

/** Text chat for one channel: history + live inserts via Supabase Realtime. */
export function useChannelChat({
  channelId,
  userId,
  enabled,
}: {
  channelId: string | null;
  userId: string | null;
  enabled: boolean;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);

  const profilesRef = useRef(new Map<string, SenderRow>());
  const sentAtRef = useRef<number[]>([]);

  const toMessage = useCallback((row: MessageRow): ChatMessage => {
    const p = profilesRef.current.get(row.user_id);
    return {
      id: row.id,
      userId: row.user_id,
      content: row.content,
      createdAt: row.created_at,
      name: senderName(p),
      avatarPath: p?.avatar_url ?? null,
    };
  }, []);

  /** Fetch any sender profiles we haven't seen yet (profiles are publicly readable). */
  const loadProfiles = useCallback(async (ids: string[]) => {
    const missing = [...new Set(ids)].filter((id) => !profilesRef.current.has(id));
    if (missing.length === 0) return;
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .in("id", missing);
    for (const p of data ?? []) profilesRef.current.set(p.id, p);
    // unknown ids (deleted users) still get an entry so we don't refetch forever
    for (const id of missing)
      if (!profilesRef.current.has(id))
        profilesRef.current.set(id, { display_name: null, username: null, avatar_url: null });
  }, []);

  /** Merge rows into state by id (dedupes the history load vs. live inserts), sorted oldest-first. */
  const merge = useCallback(
    (rows: MessageRow[]) => {
      setMessages((prev) => {
        const byId = new Map(prev.map((m) => [m.id, m]));
        for (const r of rows) byId.set(r.id, toMessage(r));
        return [...byId.values()]
          .sort((a, b) =>
            a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1,
          )
          .slice(-MAX_IN_MEMORY);
      });
    },
    [toMessage],
  );

  useEffect(() => {
    if (!enabled || !channelId) return;
    let disposed = false;
    let ch: RealtimeChannel | null = null;
    setLoading(true);

    const loadHistory = async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("channel_id", channelId)
        .order("created_at", { ascending: false })
        .limit(HISTORY_LIMIT);
      if (disposed) return;
      const rows = data ?? [];
      await loadProfiles(rows.map((r) => r.user_id));
      if (disposed) return;
      merge(rows);
      setLoading(false);
    };

    void (async () => {
      const c = await freshPlainChannel(`chat:${channelId}`);
      if (disposed) {
        void supabase.removeChannel(c);
        return;
      }
      ch = c;
      c.on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `channel_id=eq.${channelId}`,
        },
        async (payload) => {
          const row = payload.new as MessageRow;
          await loadProfiles([row.user_id]);
          if (!disposed) merge([row]);
        },
      ).subscribe((status) => {
        if (disposed) return;
        if (status === "SUBSCRIBED") {
          setConnected(true);
          void loadHistory(); // also fills any gap after a reconnect
        } else if (status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setConnected(false);
        }
      });
    })();

    return () => {
      disposed = true;
      if (ch) void supabase.removeChannel(ch);
      setMessages([]);
      setConnected(false);
    };
  }, [enabled, channelId, loadProfiles, merge]);

  const send = useCallback(
    async (raw: string): Promise<SendResult> => {
      const content = raw.trim();
      if (!content) return { ok: false, reason: "empty", message: "Type a message first." };
      if (content.length > MAX_MESSAGE_LENGTH)
        return {
          ok: false,
          reason: "too-long",
          message: `Messages can be up to ${MAX_MESSAGE_LENGTH} characters.`,
        };
      if (!channelId || !userId)
        return { ok: false, reason: "error", message: "Not signed in to this channel." };

      // 5 messages per rolling 10 seconds
      const now = Date.now();
      sentAtRef.current = sentAtRef.current.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
      if (sentAtRef.current.length >= RATE_LIMIT_COUNT) {
        const retryInMs = RATE_LIMIT_WINDOW_MS - (now - sentAtRef.current[0]!);
        return {
          ok: false,
          reason: "rate-limited",
          retryInMs,
          message: `Slow down. Try again in ${Math.ceil(retryInMs / 1000)}s.`,
        };
      }
      sentAtRef.current.push(now);

      const { data, error } = await supabase
        .from("messages")
        .insert({ channel_id: channelId, user_id: userId, content })
        .select("*")
        .single();
      if (error || !data) {
        sentAtRef.current.pop(); // a failed send shouldn't burn quota
        return {
          ok: false,
          reason: "error",
          message: "Couldn't send. Check your connection and try again.",
        };
      }
      await loadProfiles([userId]);
      merge([data]); // show immediately; the realtime echo is deduped by id
      return { ok: true };
    },
    [channelId, userId, loadProfiles, merge],
  );

  return { messages, loading, connected, send };
}
