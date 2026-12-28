import { Link } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  Check,
  CheckCheck,
  Clock,
  Loader2,
  Send,
} from "lucide-react";

import { GroupInfoDialog } from "@/components/chat/GroupInfoDialog";
import { SafetyActions } from "@/components/people/SafetyActions";
import { GroupAvatar, PersonAvatar } from "@/components/people/PersonAvatar";
import { Button } from "@/components/ui/button";
import { useChatActions } from "@/hooks/useChatActions";
import { useChatPresence } from "@/hooks/useChatPresence";
import { useConversationMembers } from "@/hooks/useConversationMembers";
import { useConversationMessages, type DisplayMessage } from "@/hooks/useConversationMessages";
import { useFriends } from "@/hooks/useFriends";
import { useProfiles } from "@/hooks/useProfiles";
import {
  MAX_CHAT_LENGTH,
  dayLabel,
  formatBubbleTime,
  personName,
  sameDay,
  type ConversationSummary,
  type PersonLite,
} from "@/lib/chat";
import { cn } from "@/lib/utils";

const NEAR_BOTTOM_PX = 100;

function Ticks({
  message,
  read,
  isGroup,
}: {
  message: DisplayMessage;
  read: boolean;
  isGroup: boolean;
}) {
  if (message.status === "sending") return <Clock className="size-3" aria-label="Sending" />;
  if (isGroup) return <Check className="size-3.5" aria-label="Sent" />;
  return read ? (
    <CheckCheck className="size-3.5 text-sky-700" aria-label="Read" />
  ) : (
    <Check className="size-3.5" aria-label="Sent" />
  );
}

function Bubble({
  message,
  mine,
  showName,
  name,
  read,
  isGroup,
  onRetry,
  onDiscard,
}: {
  message: DisplayMessage;
  mine: boolean;
  showName: boolean;
  name: string;
  read: boolean;
  isGroup: boolean;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "flex max-w-[82%] flex-col sm:max-w-[70%]",
          mine ? "items-end" : "items-start",
        )}
      >
        <div
          className={cn(
            "rounded-2xl px-3.5 py-2 text-sm shadow-sm",
            mine
              ? "rounded-br-md bg-primary text-primary-foreground"
              : "rounded-bl-md border border-border/70 bg-card",
            message.status === "failed" && "opacity-70",
          )}
        >
          {showName && !mine && <p className="mb-0.5 text-xs font-semibold text-primary">{name}</p>}
          <p className="whitespace-pre-wrap break-words leading-relaxed">{message.content}</p>
          <p
            className={cn(
              "mt-1 flex items-center justify-end gap-1 text-[10px]",
              mine ? "text-primary-foreground/70" : "text-muted-foreground",
            )}
          >
            <time dateTime={message.createdAt}>{formatBubbleTime(message.createdAt)}</time>
            {mine && message.status !== "failed" && (
              <Ticks message={message} read={read} isGroup={isGroup} />
            )}
          </p>
        </div>
        {message.status === "failed" && (
          <p className="mt-1 flex items-center gap-2 text-xs text-red-500" role="alert">
            <AlertCircle className="size-3.5" /> Not sent.
            <button type="button" className="underline underline-offset-2" onClick={onRetry}>
              Retry
            </button>
            <button type="button" className="underline underline-offset-2" onClick={onDiscard}>
              Discard
            </button>
          </p>
        )}
      </div>
    </div>
  );
}

export function ChatView({
  conversation,
  userId,
  onBack,
}: {
  conversation: ConversationSummary;
  userId: string;
  onBack: () => void;
}) {
  const cid = conversation.id;
  const isGroup = conversation.type === "group";
  const otherId = conversation.other_user_id;

  const members = useConversationMembers(cid);
  const msgs = useConversationMessages(cid, userId);
  const { peers, setTyping, setReadAt } = useChatPresence(cid, userId);
  const friends = useFriends(userId);
  const { markRead } = useChatActions();
  const [infoOpen, setInfoOpen] = useState(false);

  const senderIds = useMemo(
    () => [...new Set(msgs.messages.map((m) => m.senderId))],
    [msgs.messages],
  );
  const people = useProfiles([
    otherId,
    ...(members.data ?? []).map((m) => m.user_id),
    ...senderIds,
  ]);
  const other: PersonLite | undefined = otherId ? people.get(otherId) : undefined;
  const title = isGroup ? (conversation.name ?? "Group") : personName(other);

  const canSend =
    isGroup || friends.isLoading || (!!otherId && friends.relationTo(otherId) === "friends");

  // ---- header subtitle: typing / online-in-chat / member count
  const typingNames = Object.entries(peers)
    .filter(([, v]) => v.typing)
    .map(([id]) => personName(people.get(id)).split(" ")[0]);
  const subtitle =
    typingNames.length === 1
      ? `${typingNames[0]} is typing…`
      : typingNames.length > 1
        ? `${typingNames.slice(0, 2).join(" and ")} are typing…`
        : isGroup
          ? `${conversation.member_count} members`
          : otherId && peers[otherId]
            ? "online in this chat"
            : other?.username
              ? `@${other.username}`
              : "";

  // ---- read receipts (1-to-1): live via presence, falling back to what the database says
  const otherReadMs = useMemo(() => {
    if (isGroup || !otherId) return 0;
    const fromDb = members.data?.find((m) => m.user_id === otherId)?.last_read_at;
    const live = peers[otherId]?.readAt;
    return Math.max(fromDb ? Date.parse(fromDb) : 0, live ? Date.parse(live) : 0);
  }, [isGroup, otherId, members.data, peers]);

  // ---- mark as read while you're looking at it
  const lastIncomingId = useMemo(
    () =>
      [...msgs.messages].reverse().find((m) => m.senderId !== userId && m.status === "sent")?.id ??
      null,
    [msgs.messages, userId],
  );
  const hasUnread = conversation.unread_count > 0;
  const markedRef = useRef<string | null>(null);
  useEffect(() => {
    const mark = () => {
      if (document.visibilityState !== "visible" || !document.hasFocus()) return;
      if (!hasUnread && markedRef.current === lastIncomingId) return;
      markedRef.current = lastIncomingId;
      void markRead(cid);
      setReadAt(new Date().toISOString());
    };
    mark();
    window.addEventListener("focus", mark);
    document.addEventListener("visibilitychange", mark);
    return () => {
      window.removeEventListener("focus", mark);
      document.removeEventListener("visibilitychange", mark);
    };
  }, [cid, lastIncomingId, hasUnread, markRead, setReadAt]);

  // ---- scrolling: stick to the bottom unless the reader scrolled up
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const prevLastIdRef = useRef<string | null>(null);
  const prevHeightRef = useRef(0);
  const [newBelow, setNewBelow] = useState(0);

  const scrollToBottom = (smooth = false) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    stickRef.current = true;
    setNewBelow(0);
  };

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const last = msgs.messages[msgs.messages.length - 1];
    const lastId = last?.id ?? null;
    if (prevLastIdRef.current === null && lastId) {
      prevLastIdRef.current = lastId;
      scrollToBottom();
    } else if (lastId !== prevLastIdRef.current) {
      prevLastIdRef.current = lastId;
      if (stickRef.current || last?.senderId === userId) scrollToBottom();
      else setNewBelow((n) => n + 1);
    } else if (prevHeightRef.current) {
      el.scrollTop += el.scrollHeight - prevHeightRef.current; // older messages arrived above: keep your place
      prevHeightRef.current = 0;
    }
  }, [msgs.messages, userId]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    stickRef.current = near;
    if (near) setNewBelow(0);
  };

  // ---- composer
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const resize = () => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  const submit = () => {
    if (!text.trim()) return;
    const res = msgs.send(text);
    if (res.ok) {
      setText("");
      setNotice(null);
      setTyping(false);
      requestAnimationFrame(resize);
      stickRef.current = true;
    } else {
      setNotice(res.message);
    }
  };

  const tooLong = text.length > MAX_CHAT_LENGTH;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* header */}
      <div className="flex items-center gap-3 border-b border-border/60 px-3 py-3 sm:px-4">
        <Button
          size="icon"
          variant="ghost"
          className="md:hidden"
          onClick={onBack}
          aria-label="Back to chats"
        >
          <ArrowLeft className="size-4" />
        </Button>
        <button
          type="button"
          disabled={!isGroup}
          onClick={() => setInfoOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
          aria-label={isGroup ? "Group info" : undefined}
        >
          {isGroup ? <GroupAvatar /> : <PersonAvatar person={other} />}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{title}</span>
            <span
              className={cn(
                "block truncate text-xs",
                typingNames.length > 0 ? "text-primary" : "text-muted-foreground",
              )}
              aria-live="polite"
            >
              {subtitle}
            </span>
          </span>
        </button>
        {!isGroup && otherId && <SafetyActions userId={otherId} />}
      </div>

      {/* messages */}
      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="h-full overflow-y-auto px-3 py-4 sm:px-5"
          role="log"
          aria-live="polite"
          aria-label={`Conversation with ${title}`}
        >
          {msgs.hasOlder && (
            <div className="mb-4 flex justify-center">
              <Button
                size="sm"
                variant="quiet"
                disabled={msgs.loadingOlder}
                onClick={() => {
                  prevHeightRef.current = scrollRef.current?.scrollHeight ?? 0;
                  msgs.loadOlder();
                }}
              >
                {msgs.loadingOlder && <Loader2 className="mr-2 size-3.5 animate-spin" />}
                Load earlier messages
              </Button>
            </div>
          )}

          {msgs.isLoading ? (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
            </div>
          ) : msgs.isError ? (
            <p className="py-10 text-center text-sm text-red-500">
              Couldn&apos;t load this chat. Try again.
            </p>
          ) : msgs.messages.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No messages yet. Say hello
              {!isGroup && other ? ` to ${personName(other).split(" ")[0]}` : ""} 👋
            </p>
          ) : (
            <div className="space-y-1">
              {msgs.messages.map((m, i) => {
                const prev = msgs.messages[i - 1];
                const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
                const mine = m.senderId === userId;
                const startOfRun = newDay || prev?.senderId !== m.senderId;
                return (
                  <div key={m.id} className={cn(startOfRun && i > 0 && "pt-2")}>
                    {newDay && (
                      <div className="my-3 flex justify-center">
                        <span className="rounded-full bg-muted/60 px-3 py-1 text-[11px] text-muted-foreground">
                          {dayLabel(m.createdAt)}
                        </span>
                      </div>
                    )}
                    <Bubble
                      message={m}
                      mine={mine}
                      showName={isGroup && startOfRun}
                      name={personName(people.get(m.senderId))}
                      read={mine && !isGroup && otherReadMs >= Date.parse(m.createdAt)}
                      isGroup={isGroup}
                      onRetry={() => msgs.retry(m.id)}
                      onDiscard={() => msgs.discard(m.id)}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {newBelow > 0 && (
          <Button
            size="sm"
            variant="hero"
            className="absolute bottom-3 left-1/2 h-8 -translate-x-1/2 rounded-full px-3 shadow-lg"
            onClick={() => scrollToBottom(true)}
          >
            <ArrowDown className="mr-1 size-3.5" />
            {newBelow} new
          </Button>
        )}
      </div>

      {/* composer */}
      <div className="border-t border-border/60 px-3 py-3 sm:px-4">
        {canSend ? (
          <>
            <div className="min-h-4 text-xs text-amber-500" aria-live="polite">
              {notice}
            </div>
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={text}
                rows={1}
                aria-label="Message"
                placeholder="Type a message"
                onChange={(e) => {
                  setText(e.target.value);
                  setTyping(e.target.value.length > 0);
                  resize();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    submit();
                  }
                }}
                className="max-h-36 min-h-10 flex-1 resize-none rounded-2xl border border-border/70 bg-background/40 px-4 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              />
              <Button
                variant="hero"
                size="icon"
                className="size-10 shrink-0 rounded-full"
                onClick={submit}
                disabled={!text.trim() || tooLong}
                aria-label="Send message"
              >
                <Send className="size-4" />
              </Button>
            </div>
            {text.length > MAX_CHAT_LENGTH - 200 && (
              <p
                className={cn(
                  "mt-1 text-right text-[11px]",
                  tooLong ? "text-red-500" : "text-muted-foreground",
                )}
              >
                {text.length}/{MAX_CHAT_LENGTH}
              </p>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 py-2 text-center">
            <p className="text-sm text-muted-foreground">
              You&apos;re no longer friends with {personName(other)}, so you can&apos;t send
              messages here.
            </p>
            <Button asChild size="sm" variant="quiet">
              <Link to="/friends">Go to Friends</Link>
            </Button>
          </div>
        )}
      </div>

      {isGroup && (
        <GroupInfoDialog
          conversation={conversation}
          userId={userId}
          open={infoOpen}
          onOpenChange={setInfoOpen}
        />
      )}
    </div>
  );
}
