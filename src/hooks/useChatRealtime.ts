import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { ChatMessageRow, FriendshipRow } from "@/lib/chat";
import { personName } from "@/lib/chat";
import { appendMessage } from "@/lib/chatCache";
import { freshPlainChannel } from "@/lib/presence";

/**
 * ONE live subscription for the whole app (mounted once in the root layout) that keeps
 * messages, the chat list, unread badges and friend requests up to date. Row Level Security
 * decides what each person receives, so you only ever get your own conversations and friendships.
 */
export function useChatRealtime(userId: string | null) {
  const qc = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    if (!userId) return;
    let disposed = false;
    let ch: RealtimeChannel | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const refreshList = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void qc.invalidateQueries({ queryKey: ["conversations"] }), 250);
    };

    const announce = async (otherId: string, text: (name: string) => string) => {
      const { data } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .eq("id", otherId)
        .maybeSingle();
      if (disposed) return;
      toast(text(personName(data)), {
        action: { label: "View", onClick: () => void navigate({ to: "/friends" }) },
      });
    };

    void (async () => {
      await supabase.realtime.setAuth();
      if (disposed) return;
      const c = await freshPlainChannel(`inbox:${userId}`);
      if (disposed) {
        void supabase.removeChannel(c);
        return;
      }
      ch = c;
      c.on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload) => {
          appendMessage(qc, payload.new as ChatMessageRow);
          refreshList();
        },
      )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "conversations" },
          (payload) => {
            refreshList();
            const id = (payload.new as { id?: string } | undefined)?.id;
            if (id) void qc.invalidateQueries({ queryKey: ["conversation-members", id] });
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "friendships" },
          (payload) => {
            void qc.invalidateQueries({ queryKey: ["friendships"] });
            const row = payload.new as Partial<FriendshipRow> | undefined;
            if (!row?.status) return;
            if (
              payload.eventType === "INSERT" &&
              row.status === "pending" &&
              row.addressee_id === userId &&
              row.requester_id
            ) {
              void announce(row.requester_id, (n) => `${n} sent you a friend request`);
            } else if (
              payload.eventType === "UPDATE" &&
              row.status === "accepted" &&
              row.requester_id === userId &&
              row.addressee_id
            ) {
              void announce(row.addressee_id, (n) => `${n} accepted your friend request`);
            }
          },
        )
        .subscribe((status) => {
          if (disposed) return;
          if (status === "SUBSCRIBED") {
            refreshList(); // catch up on anything missed while disconnected
            void qc.invalidateQueries({ queryKey: ["friendships"] });
          }
        });
    })();

    return () => {
      disposed = true;
      clearTimeout(timer);
      if (ch) void supabase.removeChannel(ch);
    };
  }, [userId, qc, navigate]);
}
