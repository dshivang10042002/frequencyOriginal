import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

/** Ids of the channels the signed-in user belongs to (and isn't banned from). */
export function useMyChannelIds(userId: string | null) {
  return useQuery({
    queryKey: ["my-channel-ids", userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) throw new Error("Sign in to view your channel memberships.");
      const { data, error } = await supabase
        .from("channel_members")
        .select("channel_id")
        .eq("user_id", userId)
        .eq("is_banned", false);
      if (error) throw error;
      return data.map((r) => r.channel_id);
    },
  });
}
