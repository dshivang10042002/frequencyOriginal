import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { FriendshipRow } from "@/lib/chat";

export type Relation =
  | "self"
  | "friends"
  | "incoming" // they asked me
  | "outgoing" // I asked them
  | "declined_by_them" // they said no to me
  | "none";

/** Everything about the signed-in user's friendships, plus the actions. */
export function useFriends(userId: string | null) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["friendships", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("friendships")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as FriendshipRow[];
    },
  });

  const rows = useMemo(() => query.data ?? [], [query.data]);

  const derived = useMemo(() => {
    const friendIds: string[] = [];
    const incoming: FriendshipRow[] = [];
    const outgoing: FriendshipRow[] = [];
    const byOther = new Map<string, FriendshipRow>();
    for (const r of rows) {
      const other = r.requester_id === userId ? r.addressee_id : r.requester_id;
      byOther.set(other, r);
      if (r.status === "accepted") friendIds.push(other);
      else if (r.status === "pending") (r.addressee_id === userId ? incoming : outgoing).push(r);
    }
    return { friendIds, incoming, outgoing, byOther };
  }, [rows, userId]);

  const relationTo = useCallback(
    (otherId: string): Relation => {
      if (!userId) return "none";
      if (otherId === userId) return "self";
      const r = derived.byOther.get(otherId);
      if (!r) return "none";
      if (r.status === "accepted") return "friends";
      if (r.status === "pending") return r.requester_id === userId ? "outgoing" : "incoming";
      // declined: only blocks me when it was MY request that got declined
      return r.requester_id === userId ? "declined_by_them" : "none";
    },
    [derived.byOther, userId],
  );

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["friendships"] });
    void queryClient.invalidateQueries({ queryKey: ["conversations"] });
  };
  const fail = (e: Error) => toast.error(e.message || "Something went wrong. Try again.");

  const send = useMutation({
    mutationFn: async (otherId: string) => {
      const { data, error } = await supabase.rpc("send_friend_request", { _to: otherId });
      if (error) throw error;
      return data;
    },
    onSuccess: (status) => {
      const messages: Record<string, string> = {
        sent: "Friend request sent",
        accepted: "You're now friends",
        already_friends: "You're already friends",
        already_sent: "Request already sent",
        declined: "This person isn't accepting requests from you",
        not_found: "That person couldn't be found",
        limit: "You have too many pending requests. Cancel a few or wait for replies.",
      };
      const text = messages[status] ?? "Done";
      if (status === "sent" || status === "accepted") toast.success(text);
      else toast(text);
      refresh();
    },
    onError: fail,
  });

  const respond = useMutation({
    mutationFn: async (v: { requesterId: string; accept: boolean }) => {
      const { data, error } = await supabase.rpc("respond_friend_request", {
        _requester: v.requesterId,
        _accept: v.accept,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (status) => {
      if (status === "accepted") toast.success("Friend added");
      refresh();
    },
    onError: fail,
  });

  const cancel = useMutation({
    mutationFn: async (otherId: string) => {
      const { error } = await supabase.rpc("cancel_friend_request", { _to: otherId });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: fail,
  });

  const remove = useMutation({
    mutationFn: async (otherId: string) => {
      const { error } = await supabase.rpc("remove_friend", { _user: otherId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast("Friend removed");
      refresh();
    },
    onError: fail,
  });

  return {
    isLoading: query.isLoading,
    friendIds: derived.friendIds,
    incoming: derived.incoming,
    outgoing: derived.outgoing,
    relationTo,
    send,
    respond,
    cancel,
    remove,
  };
}
