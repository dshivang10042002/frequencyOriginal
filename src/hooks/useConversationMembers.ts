import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type MemberRow = Database["public"]["Tables"]["conversation_members"]["Row"];

/** Who is in a conversation, their role, and how far each person has read. */
export function useConversationMembers(conversationId: string) {
  return useQuery({
    queryKey: ["conversation-members", conversationId],
    staleTime: 30_000,
    refetchOnMount: "always", // read receipts come from here when the other person isn't in the chat
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversation_members")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("joined_at", { ascending: true });
      if (error) throw error;
      return data as MemberRow[];
    },
  });
}
