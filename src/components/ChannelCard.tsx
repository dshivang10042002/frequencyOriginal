import { Loader2, Lock, Radio, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { languageLabel, topicLabel, type Channel } from "@/lib/channels";
import { cn } from "@/lib/utils";

type Props = {
  channel: Channel;
  joined?: boolean;
  joining?: boolean;
  onJoin?: (channel: Channel) => void;
  onEnter?: (channel: Channel) => void;
  /** People present in the room right now (live presence). */
  liveCount?: number;
  canJoin?: boolean;
};

export function ChannelCard({
  channel,
  joined,
  joining,
  onJoin,
  onEnter,
  liveCount,
  canJoin = true,
}: Props) {
  const full = channel.member_count >= channel.max_members;
  const topic = topicLabel(channel.topic_tag);

  return (
    <article className="card-premium group flex h-full flex-col rounded-2xl p-6 transition-all duration-500 hover:-translate-y-1 hover:border-primary/50">
      <div className="flex items-start justify-between gap-3">
        <div className="panel-instrument flex items-center gap-2 rounded-full px-3 py-1.5">
          <Radio className="size-3.5 text-primary" />
          <span className="font-serif text-sm text-primary">{channel.frequency_code ?? "—"}</span>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users className="size-3.5" />
            {channel.member_count}/{channel.max_members}
          </span>
          {liveCount !== undefined && (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 text-xs",
                liveCount > 0 ? "text-emerald-500" : "text-muted-foreground",
              )}
              aria-label={`${liveCount} live now`}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  liveCount > 0 ? "animate-pulse bg-emerald-500" : "bg-muted-foreground/40",
                )}
              />
              {liveCount} live
            </span>
          )}
        </div>
      </div>

      <h3 className="mt-5 font-serif text-xl leading-snug tracking-tight">{channel.name}</h3>
      {channel.description && (
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {channel.description}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-border/70 px-2.5 py-1 text-xs text-muted-foreground">
          {languageLabel(channel.language)}
        </span>
        {topic && (
          <span className="rounded-full border border-primary/25 px-2.5 py-1 text-xs text-primary">
            {topic}
          </span>
        )}
        {channel.is_private && (
          <span className="inline-flex items-center gap-1 rounded-full border border-border/70 px-2.5 py-1 text-xs text-muted-foreground">
            <Lock className="size-3" /> Private
          </span>
        )}
      </div>

      <div className="mt-6 flex-1" />

      {joined ? (
        <Button variant="hero" className="w-full" onClick={() => onEnter?.(channel)}>
          Enter room
        </Button>
      ) : (
        <Button
          variant="hero"
          className="w-full"
          disabled={!canJoin || joining || full}
          onClick={() => onJoin?.(channel)}
        >
          {joining ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Joining…
            </>
          ) : full ? (
            "Room full"
          ) : (
            "Join channel"
          )}
        </Button>
      )}
    </article>
  );
}
