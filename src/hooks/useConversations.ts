import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { ConversationSummary } from "@/lib/chat";

/** The chat list (DMs + groups) with previews and unread counts. Kept fresh by ChatRealtimeBridge. */
export function useConversations(userId: string | null) {
  const query = useQuery({
    queryKey: ["conversations", userId],
    enabled: !!userId,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_conversations");
      if (error) throw error;
      return data as ConversationSummary[];
    },
  });
  const conversations = useMemo(() => query.data ?? [], [query.data]);
  const totalUnread = useMemo(
    () => conversations.reduce((n, c) => n + (c.unread_count ?? 0), 0),
    [conversations],
  );
  return { conversations, totalUnread, isLoading: query.isLoading, isFetching: query.isFetching };
}
