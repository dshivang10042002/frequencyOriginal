import { useCallback, useMemo, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { MAX_CHAT_LENGTH, type ChatMessageRow } from "@/lib/chat";
import { appendMessage } from "@/lib/chatCache";

const PAGE_SIZE = 40;
/** Client-side limit: 5 messages per 10 seconds. */
const RATE_COUNT = 5;
const RATE_WINDOW_MS = 10_000;

export type DisplayMessage = {
  id: string;
  senderId: string;
  content: string;
  createdAt: string;
  status: "sent" | "sending" | "failed";
};

export type SendResult = { ok: true } | { ok: false; message: string };

type Pending = { tempId: string; content: string; createdAt: string; failed: boolean };

/** Messages for one conversation: paged history, live inserts (via the bridge), and optimistic sending. */
export function useConversationMessages(conversationId: string, userId: string | null) {
  const qc = useQueryClient();
  const [pending, setPending] = useState<Pending[]>([]);
  const sentAtRef = useRef<number[]>([]);

  const query = useInfiniteQuery({
    queryKey: ["chat-messages", conversationId],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      let q = supabase
        .from("chat_messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE);
      if (pageParam) q = q.lt("created_at", pageParam);
      const { data, error } = await q;
      if (error) throw error;
      return data as ChatMessageRow[];
    },
    getNextPageParam: (last) =>
      last.length === PAGE_SIZE ? (last[last.length - 1]?.created_at ?? undefined) : undefined,
    staleTime: 60_000,
  });

  const messages = useMemo<DisplayMessage[]>(() => {
    const real = (query.data?.pages ?? [])
      .flat()
      .reverse()
      .map<DisplayMessage>((m) => ({
        id: m.id,
        senderId: m.sender_id,
        content: m.content,
        createdAt: m.created_at,
        status: "sent",
      }));
    const mine = pending.map<DisplayMessage>((p) => ({
      id: p.tempId,
      senderId: userId ?? "",
      content: p.content,
      createdAt: p.createdAt,
      status: p.failed ? "failed" : "sending",
    }));
    return [...real, ...mine];
  }, [query.data, pending, userId]);

  const deliver = useCallback(
    async (tempId: string, content: string) => {
      if (!userId) return;
      const { data, error } = await supabase
        .from("chat_messages")
        .insert({ conversation_id: conversationId, sender_id: userId, content })
        .select("*")
        .single();
      if (error || !data) {
        setPending((p) => p.map((x) => (x.tempId === tempId ? { ...x, failed: true } : x)));
        return;
      }
      appendMessage(qc, data); // real message first, then drop the placeholder: no flicker
      setPending((p) => p.filter((x) => x.tempId !== tempId));
      void qc.invalidateQueries({ queryKey: ["conversations"] });
    },
    [conversationId, qc, userId],
  );

  const send = useCallback(
    (raw: string): SendResult => {
      const content = raw.trim();
      if (!content) return { ok: false, message: "Type a message first." };
      if (content.length > MAX_CHAT_LENGTH)
        return { ok: false, message: `Messages can be up to ${MAX_CHAT_LENGTH} characters.` };
      if (!userId) return { ok: false, message: "You're signed out." };

      const now = Date.now();
      sentAtRef.current = sentAtRef.current.filter((t) => now - t < RATE_WINDOW_MS);
      if (sentAtRef.current.length >= RATE_COUNT) {
        const wait = Math.ceil((RATE_WINDOW_MS - (now - (sentAtRef.current[0] ?? now))) / 1000);
        return { ok: false, message: `Slow down. Try again in ${wait}s.` };
      }
      sentAtRef.current.push(now);

      const tempId = `pending-${now}-${Math.random().toString(36).slice(2, 8)}`;
      setPending((p) => [
        ...p,
        { tempId, content, createdAt: new Date(now).toISOString(), failed: false },
      ]);
      void deliver(tempId, content);
      return { ok: true };
    },
    [deliver, userId],
  );

  const retry = useCallback(
    (tempId: string) => {
      const item = pending.find((p) => p.tempId === tempId);
      if (!item) return;
      setPending((p) => p.map((x) => (x.tempId === tempId ? { ...x, failed: false } : x)));
      void deliver(tempId, item.content);
    },
    [deliver, pending],
  );

  const discard = useCallback((tempId: string) => {
    setPending((p) => p.filter((x) => x.tempId !== tempId));
  }, []);

  return {
    messages,
    isLoading: query.isLoading,
    isError: query.isError,
    hasOlder: !!query.hasNextPage,
    loadingOlder: query.isFetchingNextPage,
    loadOlder: () => void query.fetchNextPage(),
    send,
    retry,
    discard,
  };
}
