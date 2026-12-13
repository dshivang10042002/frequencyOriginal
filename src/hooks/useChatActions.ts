import { useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";

/** Starting chats, creating and managing groups, marking read. */
export function useChatActions() {
  const qc = useQueryClient();
  const navigate = useNavigate();

  const openChat = (id: string) => void navigate({ to: "/messages", search: { c: id } });
  const refreshList = () => void qc.invalidateQueries({ queryKey: ["conversations"] });
  const refreshMembers = (cid: string) =>
    void qc.invalidateQueries({ queryKey: ["conversation-members", cid] });
  const fail = (e: Error) => toast.error(e.message || "Something went wrong. Try again.");

  const startDm = useMutation({
    mutationFn: async (friendId: string) => {
      const { data, error } = await supabase.rpc("start_dm", { _friend: friendId });
      if (error) throw error;
      return data;
    },
    onSuccess: (id) => {
      refreshList();
      openChat(id);
    },
    onError: fail,
  });

  const createGroup = useMutation({
    mutationFn: async (v: { name: string; memberIds: string[] }) => {
      const { data, error } = await supabase.rpc("create_group", {
        _name: v.name,
        _members: v.memberIds,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (id) => {
      toast.success("Group created");
      refreshList();
      openChat(id);
    },
    onError: fail,
  });

  const addMembers = useMutation({
    mutationFn: async (v: { cid: string; memberIds: string[] }) => {
      const { data, error } = await supabase.rpc("add_group_members", {
        _cid: v.cid,
        _members: v.memberIds,
      });
      if (error) throw error;
      return { added: data, cid: v.cid };
    },
    onSuccess: ({ added, cid }) => {
      toast.success(added === 1 ? "1 person added" : `${added} people added`);
      refreshMembers(cid);
      refreshList();
    },
    onError: fail,
  });

  const removeMember = useMutation({
    mutationFn: async (v: { cid: string; userId: string }) => {
      const { error } = await supabase.rpc("remove_group_member", { _cid: v.cid, _user: v.userId });
      if (error) throw error;
      return v.cid;
    },
    onSuccess: (cid) => {
      refreshMembers(cid);
      refreshList();
    },
    onError: fail,
  });

  const renameGroup = useMutation({
    mutationFn: async (v: { cid: string; name: string }) => {
      const { error } = await supabase.rpc("rename_group", { _cid: v.cid, _name: v.name });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Group renamed");
      refreshList();
    },
    onError: fail,
  });

  const leaveGroup = useMutation({
    mutationFn: async (cid: string) => {
      const { error } = await supabase.rpc("leave_conversation", { _cid: cid });
      if (error) throw error;
    },
    onSuccess: () => {
      toast("You left the group");
      refreshList();
      void navigate({ to: "/messages", search: {} });
    },
    onError: fail,
  });

  const markRead = useCallback(
    async (cid: string) => {
      const { error } = await supabase.rpc("mark_conversation_read", { _cid: cid });
      if (!error) void qc.invalidateQueries({ queryKey: ["conversations"] });
    },
    [qc],
  );

  return { startDm, createGroup, addMembers, removeMember, renameGroup, leaveGroup, markRead };
}
