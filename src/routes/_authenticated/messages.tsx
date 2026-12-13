import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, MessagesSquare } from "lucide-react";

import { ChatView } from "@/components/chat/ChatView";
import { ConversationList } from "@/components/chat/ConversationList";
import { NewChatDialog, NewGroupDialog } from "@/components/chat/NewChatDialogs";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useConversations } from "@/hooks/useConversations";
import { useProfiles } from "@/hooks/useProfiles";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/messages")({
  validateSearch: (search: Record<string, unknown>): { c?: string } =>
    typeof search["c"] === "string" ? { c: search["c"] } : {},
  head: () => ({
    meta: [
      { title: "Messages — Frequency" },
      {
        name: "description",
        content: "Chat one-to-one and in groups with your friends on Frequency.",
      },
      { property: "og:title", content: "Messages — Frequency" },
      { property: "og:description", content: "Chat with your friends and groups." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MessagesPage,
});

function MessagesPage() {
  const { c } = Route.useSearch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { conversations, isLoading, isFetching } = useConversations(userId);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);

  const people = useProfiles(
    conversations.flatMap((x) => [x.other_user_id, x.last_message_sender]),
  );

  const active = c ? conversations.find((x) => x.id === c) : undefined;
  const select = (id: string) => void navigate({ to: "/messages", search: { c: id } });
  const back = () => void navigate({ to: "/messages", search: {} });

  return (
    <section className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6">
      <div className="card-premium flex h-[calc(100dvh-6.5rem)] min-h-[28rem] overflow-hidden rounded-2xl">
        {/* chat list: always visible on desktop; on phones only until you open a chat */}
        <aside
          className={cn(
            "min-h-0 w-full border-border/60 md:w-[22rem] md:shrink-0 md:border-r",
            c ? "hidden md:block" : "block",
          )}
        >
          {userId && (
            <ConversationList
              conversations={conversations}
              activeId={c ?? null}
              userId={userId}
              people={people}
              loading={isLoading}
              onSelect={select}
              onNewChat={() => setNewChatOpen(true)}
              onNewGroup={() => setNewGroupOpen(true)}
            />
          )}
        </aside>

        <div className={cn("min-h-0 min-w-0 flex-1", c ? "block" : "hidden md:block")}>
          {active && userId ? (
            <ChatView key={active.id} conversation={active} userId={userId} onBack={back} />
          ) : c && (isLoading || isFetching) ? (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : c ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
              <p className="text-sm text-muted-foreground">
                This chat isn&apos;t available. It may have been deleted, or you&apos;re no longer
                in it.
              </p>
              <Button variant="quiet" onClick={back}>
                Back to chats
              </Button>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <span className="flex size-14 items-center justify-center rounded-full border border-primary/30 text-primary">
                <MessagesSquare className="size-6" />
              </span>
              <h2 className="font-serif text-2xl tracking-tight">Your messages</h2>
              <p className="max-w-xs text-sm text-muted-foreground">
                Pick a chat on the left, or start a new one with a friend.
              </p>
              <Button variant="hero" onClick={() => setNewChatOpen(true)}>
                New chat
              </Button>
            </div>
          )}
        </div>
      </div>

      <NewChatDialog open={newChatOpen} onOpenChange={setNewChatOpen} />
      <NewGroupDialog open={newGroupOpen} onOpenChange={setNewGroupOpen} />
    </section>
  );
}
