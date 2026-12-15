import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { Channel } from "@/lib/channels";

/** Join a public channel as the signed-in user, then open its room. Shared by Discover and the landing page. */
export function useJoinPublicChannel(userId: string | null) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async (channel: Pick<Channel, "id" | "name" | "frequency_code">) => {
      if (!userId) throw new Error("Sign in to join a channel.");
      const { error } = await supabase
        .from("channel_members")
        .insert({ channel_id: channel.id, user_id: userId, role: "member" });
      if (error) throw error;
      return channel;
    },
    onSuccess: (channel) => {
      toast.success(
        `Tuned in to ${channel.name}${channel.frequency_code ? ` · ${channel.frequency_code}` : ""}`,
      );
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      queryClient.invalidateQueries({ queryKey: ["landing-public-channels"] });
      queryClient.invalidateQueries({ queryKey: ["my-channel-ids"] });
      navigate({ to: "/channel", search: { id: channel.id } });
    },
    onError: (e: Error) => toast.error(e.message || "Couldn't join that channel."),
  });
}
