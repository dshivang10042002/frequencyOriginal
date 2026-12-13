import { Check, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFriends } from "@/hooks/useFriends";

/**
 * The right button for however you're connected to this person: add, requested, accept/decline, or friends.
 * `compact` = small icon version for tight spaces such as the member list in a channel room.
 */
export function FriendAction({ userId, compact = false }: { userId: string; compact?: boolean }) {
  const { session } = useAuth();
  const me = session?.user?.id ?? null;
  const friends = useFriends(me);

  if (!me || userId === me) return null;
  const relation = friends.relationTo(userId);

  if (relation === "friends") {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
        title="You're friends"
      >
        <Check className="size-3.5 text-primary" />
        {!compact && "Friends"}
      </span>
    );
  }

  if (relation === "incoming") {
    return (
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="hero"
          disabled={friends.respond.isPending}
          onClick={() => friends.respond.mutate({ requesterId: userId, accept: true })}
        >
          Accept
        </Button>
        {!compact && (
          <Button
            size="sm"
            variant="quiet"
            disabled={friends.respond.isPending}
            onClick={() => friends.respond.mutate({ requesterId: userId, accept: false })}
          >
            Decline
          </Button>
        )}
      </div>
    );
  }

  if (relation === "outgoing") {
    return compact ? (
      <button
        type="button"
        title="Request sent. Click to cancel"
        aria-label="Cancel friend request"
        onClick={() => friends.cancel.mutate(userId)}
        className="inline-flex size-7 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
      >
        <Check className="size-3.5" />
      </button>
    ) : (
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Requested</span>
        <Button
          size="sm"
          variant="quiet"
          disabled={friends.cancel.isPending}
          onClick={() => friends.cancel.mutate(userId)}
        >
          Cancel
        </Button>
      </div>
    );
  }

  if (relation === "declined_by_them") return null;

  return compact ? (
    <button
      type="button"
      title="Add friend"
      aria-label="Add friend"
      disabled={friends.send.isPending}
      onClick={() => friends.send.mutate(userId)}
      className="inline-flex size-7 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-50"
    >
      <UserPlus className="size-3.5" />
    </button>
  ) : (
    <Button
      size="sm"
      variant="quiet"
      disabled={friends.send.isPending}
      onClick={() => friends.send.mutate(userId)}
    >
      <UserPlus className="size-4" /> Add friend
    </Button>
  );
}
