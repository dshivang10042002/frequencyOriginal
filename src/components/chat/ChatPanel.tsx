import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, Loader2, Send } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FriendAction } from "@/components/people/FriendAction";
import { useAvatarUrl } from "@/hooks/useAuth";
import { MAX_MESSAGE_LENGTH, useChannelChat, type ChatMessage } from "@/hooks/useChannelChat";
import { cn } from "@/lib/utils";

const NEAR_BOTTOM_PX = 80;

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function MessageRow({ message, mine }: { message: ChatMessage; mine: boolean }) {
  const url = useAvatarUrl(message.avatarPath);
  return (
    <li className="flex items-start gap-3 py-2">
      <Avatar className="size-8 shrink-0">
        {url && <AvatarImage src={url} alt="" />}
        <AvatarFallback className="font-serif text-xs">
          {message.name.slice(0, 1).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className={cn("truncate text-sm font-medium", mine && "text-primary")}>
            {message.name}
            {mine && <span className="ml-1 text-xs font-normal text-muted-foreground">(you)</span>}
          </span>
          <time className="shrink-0 text-[11px] text-muted-foreground" dateTime={message.createdAt}>
            {formatTime(message.createdAt)}
          </time>
          {!mine && (
            <span className="ml-auto shrink-0 self-center">
              <FriendAction userId={message.userId} compact />
            </span>
          )}
        </p>
        {/* React escapes the text; whitespace-pre-wrap keeps line breaks, break-words stops overflow */}
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.content}</p>
      </div>
    </li>
  );
}

export function ChatPanel({
  channelId,
  userId,
  enabled,
}: {
  channelId: string;
  userId: string | null;
  enabled: boolean;
}) {
  const { messages, loading, connected, send } = useChannelChat({ channelId, userId, enabled });
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true); // true while the reader is at (or near) the bottom
  const seenCountRef = useRef(0);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    stickRef.current = true;
    setUnread(0);
  }, []);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    stickRef.current = nearBottom;
    if (nearBottom) setUnread(0);
  };

  // Auto-scroll to the latest message, unless the reader scrolled up (then show a "new" pill).
  useLayoutEffect(() => {
    const added = messages.length - seenCountRef.current;
    seenCountRef.current = messages.length;
    if (added <= 0) return;
    const last = messages[messages.length - 1];
    if (stickRef.current || last?.userId === userId) scrollToBottom();
    else setUnread((n) => n + added);
  }, [messages, userId, scrollToBottom]);

  // Clear the rate-limit / error notice after a few seconds
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const submit = async () => {
    if (sending || !text.trim()) return;
    setSending(true);
    const res = await send(text);
    setSending(false);
    if (res.ok) {
      setText("");
      setNotice(null);
    } else {
      setNotice(res.message); // keep the text so nothing is lost
    }
  };

  const tooLong = text.length > MAX_MESSAGE_LENGTH;

  return (
    <div className="card-premium flex h-[32rem] flex-col rounded-2xl p-5 lg:h-[calc(100vh-14rem)] lg:max-h-[44rem]">
      <div className="flex items-center justify-between">
        <p className="eyebrow">Chat</p>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 text-xs",
            connected ? "text-emerald-500" : "text-muted-foreground",
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              connected ? "bg-emerald-500" : "bg-muted-foreground/50",
            )}
          />
          {connected ? "Live" : "Connecting…"}
        </span>
      </div>

      <div className="relative mt-3 min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="h-full overflow-y-auto pr-1"
          role="log"
          aria-live="polite"
          aria-label="Channel chat"
        >
          {loading ? (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <p className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">
              No messages yet. Say hello 👋
            </p>
          ) : (
            <ul className="divide-y divide-border/40">
              {messages.map((m) => (
                <MessageRow key={m.id} message={m} mine={m.userId === userId} />
              ))}
            </ul>
          )}
        </div>

        {unread > 0 && (
          <Button
            size="sm"
            variant="hero"
            className="absolute bottom-2 left-1/2 h-8 -translate-x-1/2 rounded-full px-3 shadow-lg"
            onClick={() => scrollToBottom(true)}
          >
            <ArrowDown className="mr-1 size-3.5" />
            {unread} new
          </Button>
        )}
      </div>

      <div className="mt-3 border-t border-border/60 pt-3">
        <div className="min-h-5 text-xs text-amber-500" aria-live="polite">
          {notice}
        </div>
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void submit();
              }
            }}
            rows={1}
            placeholder="Message the channel…"
            aria-label="Message"
            className="max-h-28 min-h-10 flex-1 resize-none rounded-lg border border-border/70 bg-background/40 px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          />
          <Button
            variant="hero"
            size="icon"
            onClick={() => void submit()}
            disabled={sending || !text.trim() || tooLong}
            aria-label="Send message"
          >
            {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </Button>
        </div>
        <p
          className={cn(
            "mt-1 text-right text-[11px]",
            tooLong ? "text-red-500" : "text-muted-foreground",
          )}
        >
          {text.length}/{MAX_MESSAGE_LENGTH} · Enter to send, Shift+Enter for a new line
        </p>
      </div>
    </div>
  );
}
