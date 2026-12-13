import { useMemo, useState } from "react";
import { Loader2, LogOut, UserMinus } from "lucide-react";

import { FriendPicker } from "@/components/chat/FriendPicker";
import { PersonAvatar } from "@/components/people/PersonAvatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useChatActions } from "@/hooks/useChatActions";
import { useConversationMembers } from "@/hooks/useConversationMembers";
import { useFriends } from "@/hooks/useFriends";
import { useProfiles } from "@/hooks/useProfiles";
import { personName, type ConversationSummary } from "@/lib/chat";

export function GroupInfoDialog({
  conversation,
  userId,
  open,
  onOpenChange,
}: {
  conversation: ConversationSummary;
  userId: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const cid = conversation.id;
  const isAdmin = conversation.my_role === "admin";
  const members = useConversationMembers(cid);
  const friends = useFriends(userId);
  const { addMembers, removeMember, renameGroup, leaveGroup } = useChatActions();

  const memberRows = useMemo(() => members.data ?? [], [members.data]);
  const memberIds = useMemo(() => new Set(memberRows.map((m) => m.user_id)), [memberRows]);
  const addable = useMemo(
    () => friends.friendIds.filter((id) => !memberIds.has(id)),
    [friends.friendIds, memberIds],
  );
  const people = useProfiles([...memberRows.map((m) => m.user_id), ...addable]);

  const [name, setName] = useState(conversation.name ?? "");
  const [adding, setAdding] = useState(false);
  const [toAdd, setToAdd] = useState<ReadonlySet<string>>(new Set());
  const [confirmLeave, setConfirmLeave] = useState(false);

  const toggle = (id: string) =>
    setToAdd((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const sorted = [...memberRows].sort((a, b) =>
    a.role === b.role
      ? personName(people.get(a.user_id)).localeCompare(personName(people.get(b.user_id)))
      : a.role === "admin"
        ? -1
        : 1,
  );
  const nameChanged = name.trim() !== (conversation.name ?? "") && name.trim().length > 0;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Group info</DialogTitle>
            <DialogDescription>{conversation.member_count} members</DialogDescription>
          </DialogHeader>

          {isAdmin ? (
            <div className="flex gap-2">
              <Input
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                aria-label="Group name"
              />
              <Button
                variant="quiet"
                disabled={!nameChanged || renameGroup.isPending}
                onClick={() => renameGroup.mutate({ cid, name: name.trim() })}
              >
                Save
              </Button>
            </div>
          ) : (
            <p className="font-serif text-xl tracking-tight">{conversation.name}</p>
          )}

          <div>
            <p className="eyebrow">Members</p>
            <ul className="mt-2 divide-y divide-border/50">
              {sorted.map((m) => {
                const person = people.get(m.user_id);
                return (
                  <li key={m.user_id} className="flex items-center gap-3 py-2.5">
                    <PersonAvatar person={person} className="size-9" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {personName(person)}
                        {m.user_id === userId && (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            (you)
                          </span>
                        )}
                      </p>
                      {person?.username && (
                        <p className="truncate text-xs text-muted-foreground">@{person.username}</p>
                      )}
                    </div>
                    {m.role === "admin" && (
                      <span className="rounded-full border border-primary/30 px-2 py-0.5 text-[10px] tracking-wide text-primary">
                        ADMIN
                      </span>
                    )}
                    {isAdmin && m.user_id !== userId && (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove ${personName(person)} from the group`}
                        title="Remove from group"
                        disabled={removeMember.isPending}
                        onClick={() => removeMember.mutate({ cid, userId: m.user_id })}
                      >
                        <UserMinus className="size-4" />
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {isAdmin && (
            <div>
              {adding ? (
                <div className="space-y-3">
                  <p className="eyebrow">Add from your friends</p>
                  <FriendPicker
                    ids={addable}
                    people={people}
                    selected={toAdd}
                    onToggle={toggle}
                    empty="All your friends are already in this group."
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="hero"
                      disabled={toAdd.size === 0 || addMembers.isPending}
                      onClick={() =>
                        addMembers.mutate(
                          { cid, memberIds: [...toAdd] },
                          {
                            onSuccess: () => {
                              setToAdd(new Set());
                              setAdding(false);
                            },
                          },
                        )
                      }
                    >
                      {addMembers.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                      Add {toAdd.size > 0 ? toAdd.size : ""}
                    </Button>
                    <Button variant="quiet" onClick={() => setAdding(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="quiet" onClick={() => setAdding(true)}>
                  Add people
                </Button>
              )}
            </div>
          )}

          <Button
            variant="ghost"
            className="justify-start text-red-500 hover:text-red-500"
            onClick={() => setConfirmLeave(true)}
          >
            <LogOut className="size-4" /> Leave group
          </Button>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave &ldquo;{conversation.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;ll lose access to this group&apos;s messages.
              {isAdmin && " Another member will become the admin."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                leaveGroup.mutate(cid);
                onOpenChange(false);
              }}
            >
              Leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
