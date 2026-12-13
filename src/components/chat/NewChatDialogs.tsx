import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2 } from "lucide-react";

import { FriendPicker } from "@/components/chat/FriendPicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useChatActions } from "@/hooks/useChatActions";
import { useFriends } from "@/hooks/useFriends";
import { useProfiles } from "@/hooks/useProfiles";

const NO_FRIENDS = (
  <>
    You don&apos;t have any friends to message yet.{" "}
    <Link to="/friends" className="text-primary underline underline-offset-4">
      Find people
    </Link>
  </>
);

export function NewChatDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { user } = useAuth();
  const friends = useFriends(user?.id ?? null);
  const people = useProfiles(friends.friendIds);
  const { startDm } = useChatActions();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New chat</DialogTitle>
          <DialogDescription>Pick a friend to message.</DialogDescription>
        </DialogHeader>
        <FriendPicker
          ids={friends.friendIds}
          people={people}
          empty={NO_FRIENDS}
          onPick={(id) => {
            startDm.mutate(id, { onSuccess: () => onOpenChange(false) });
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

export function NewGroupDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { user } = useAuth();
  const friends = useFriends(user?.id ?? null);
  const people = useProfiles(friends.friendIds);
  const { createGroup } = useChatActions();
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const canCreate = name.trim().length > 0 && selected.size >= 2 && !createGroup.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) {
          setName("");
          setSelected(new Set());
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New group</DialogTitle>
          <DialogDescription>
            Name your group and pick at least 2 of your friends.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="group-name">Group name</Label>
          <Input
            id="group-name"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            placeholder="Weekend cricket crew"
          />
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">
            Add friends <span className="text-muted-foreground">({selected.size} selected)</span>
          </p>
          <FriendPicker
            ids={friends.friendIds}
            people={people}
            selected={selected}
            onToggle={toggle}
            empty={NO_FRIENDS}
          />
        </div>

        <DialogFooter>
          <Button variant="quiet" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="hero"
            disabled={!canCreate}
            onClick={() =>
              createGroup.mutate(
                { name: name.trim(), memberIds: [...selected] },
                {
                  onSuccess: () => {
                    onOpenChange(false);
                    setName("");
                    setSelected(new Set());
                  },
                },
              )
            }
          >
            {createGroup.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Create group
          </Button>
        </DialogFooter>
        {friends.friendIds.length > 0 && friends.friendIds.length < 2 && (
          <p className="text-xs text-muted-foreground">
            You need at least 2 friends to make a group.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
