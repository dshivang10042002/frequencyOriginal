import { useMemo, useState } from "react";
import { Loader2, MessageSquarePlus, Search, UsersRound } from "lucide-react";

import { GroupAvatar, PersonAvatar } from "@/components/people/PersonAvatar";
import { Button } from "@/components/ui/button";
import { formatListTime, personName, type ConversationSummary, type PersonLite } from "@/lib/chat";
import { cn } from "@/lib/utils";

function titleOf(c: ConversationSummary, people: Map<string, PersonLite>) {
  return c.type === "group"
    ? (c.name ?? "Group")
    : personName(c.other_user_id ? people.get(c.other_user_id) : undefined);
}

function previewOf(c: ConversationSummary, people: Map<string, PersonLite>, userId: string) {
  if (!c.last_message_text) return c.type === "group" ? "No messages yet" : "Say hello 👋";
  if (c.last_message_sender === userId) return `You: ${c.last_message_text}`;
  if (c.type === "group") {
    const who = personName(
      c.last_message_sender ? people.get(c.last_message_sender) : undefined,
    ).split(" ")[0];
    return `${who}: ${c.last_message_text}`;
  }
  return c.last_message_text;
}

export function ConversationList({
  conversations,
  activeId,
  userId,
  people,
  loading,
  onSelect,
  onNewChat,
  onNewGroup,
}: {
  conversations: ConversationSummary[];
  activeId: string | null;
  userId: string;
  people: Map<string, PersonLite>;
  loading: boolean;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onNewGroup: () => void;
}) {
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => titleOf(c, people).toLowerCase().includes(q));
  }, [conversations, people, query]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
        <h2 className="font-serif text-xl tracking-tight">Chats</h2>
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            onClick={onNewGroup}
            aria-label="New group"
            title="New group"
          >
            <UsersRound className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={onNewChat}
            aria-label="New chat"
            title="New chat"
          >
            <MessageSquarePlus className="size-4" />
          </Button>
        </div>
      </div>

      <div className="px-4 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats"
            aria-label="Search chats"
            className="h-9 w-full rounded-full border border-border/70 bg-background/40 pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex justify-center py-10 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              No chats yet. Message a friend or start a group.
            </p>
            <Button variant="hero" size="sm" onClick={onNewChat}>
              <MessageSquarePlus className="size-4" /> New chat
            </Button>
          </div>
        ) : visible.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">
            No chats match &ldquo;{query}&rdquo;.
          </p>
        ) : (
          <ul>
            {visible.map((c) => {
              const unread = c.unread_count > 0;
              const other = c.other_user_id ? people.get(c.other_user_id) : undefined;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(c.id)}
                    aria-current={c.id === activeId ? "true" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 border-l-2 border-transparent px-4 py-3 text-left transition-colors hover:bg-muted/40",
                      c.id === activeId && "border-primary bg-muted/50",
                    )}
                  >
                    {c.type === "group" ? (
                      <GroupAvatar className="size-11" />
                    ) : (
                      <PersonAvatar person={other} className="size-11" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p
                          className={cn(
                            "truncate text-sm",
                            unread ? "font-semibold" : "font-medium",
                          )}
                        >
                          {titleOf(c, people)}
                        </p>
                        <time
                          className={cn(
                            "shrink-0 text-[11px]",
                            unread ? "text-primary" : "text-muted-foreground",
                          )}
                        >
                          {formatListTime(c.last_message_at)}
                        </time>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={cn(
                            "truncate text-xs",
                            unread ? "text-foreground" : "text-muted-foreground",
                            !c.last_message_text && "italic",
                          )}
                        >
                          {previewOf(c, people, userId)}
                        </p>
                        {unread && (
                          <span
                            className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground"
                            aria-label={`${c.unread_count} unread`}
                          >
                            {c.unread_count > 99 ? "99+" : c.unread_count}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
