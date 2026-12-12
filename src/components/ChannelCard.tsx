import type { ReactNode } from "react";
import { Loader2, Lock, Mic, Radio, Users } from "lucide-react";

import { ChannelWaveform } from "@/components/ChannelWaveform";
import { cardActionClass } from "@/lib/cardStyles";
import { languageLabel, topicLabel, type Channel } from "@/lib/channels";
import { cn } from "@/lib/utils";

/** The fields a card needs, so it also works with the trimmed rows the landing page gets. */
export type CardChannel = Pick<
  Channel,
  | "id"
  | "name"
  | "description"
  | "language"
  | "topic_tag"
  | "frequency_code"
  | "member_count"
  | "max_members"
> & { is_private?: boolean };

type Props<T extends CardChannel> = {
  channel: T;
  joined?: boolean;
  joining?: boolean;
  onJoin?: (channel: T) => void;
  onEnter?: (channel: T) => void;
  /** People in the room right now (live presence). Leave undefined when unknown (e.g. signed out). */
  liveCount?: number | undefined;
  canJoin?: boolean;
  /** Replaces the default join / enter button, e.g. a "Sign in to join" link on the landing page. */
  action?: ReactNode;
};

/**
 * Same look as the demo rooms on the landing page: language eyebrow, serif title, status chip,
 * stats row, the "instrument panel" waveform, and a pill call to action.
 */
export function ChannelCard<T extends CardChannel>({
  channel,
  joined,
  joining,
  onJoin,
  onEnter,
  liveCount,
  canJoin = true,
  action,
}: Props<T>) {
  const full = channel.member_count >= channel.max_members;
  const topic = topicLabel(channel.topic_tag);
  const live = (liveCount ?? 0) > 0;

  return (
    <article className="card-premium group flex h-full flex-col overflow-hidden rounded-2xl p-6 transition-all duration-500 hover:-translate-y-1 hover:border-primary/50">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">{languageLabel(channel.language)}</p>
          <h3 className="mt-2 break-words font-serif text-xl tracking-tight">{channel.name}</h3>
        </div>

        {live ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/30 px-2.5 py-1 text-[0.65rem] tracking-wide text-primary">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
            </span>
            LIVE
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/70 px-2.5 py-1 text-[0.65rem] tracking-wide text-muted-foreground">
            <span className="size-1.5 rounded-full bg-muted-foreground/50" />
            {full ? "FULL" : "OPEN"}
          </span>
        )}
      </div>

      {channel.description && (
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {channel.description}
        </p>
      )}

      {(topic || channel.is_private) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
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
      )}

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Users className="size-3.5" /> {channel.member_count}/{channel.max_members} members
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Radio className="size-3.5" /> {channel.frequency_code ?? "—"}
        </span>
      </div>

      <div className="panel-instrument mt-5 rounded-xl border border-border p-4">
        <p className="text-xs tracking-wide text-muted-foreground">
          {live ? (
            <span className="text-primary">{liveCount} on air right now</span>
          ) : full ? (
            "Room is full right now"
          ) : liveCount === undefined ? (
            "Public channel — open to join"
          ) : (
            "Channel open — nobody on air"
          )}
        </p>
        <div className="mt-3">
          <ChannelWaveform active={live} />
        </div>
      </div>

      <div className="mt-auto pt-5">
        {action ??
          (joined ? (
            <button
              type="button"
              onClick={() => onEnter?.(channel)}
              className={cn(
                cardActionClass,
                "border-primary bg-primary/15 text-primary hover:bg-primary/25",
              )}
            >
              <Mic className="size-4" /> Enter room
            </button>
          ) : (
            <button
              type="button"
              disabled={!canJoin || joining || full}
              onClick={() => onJoin?.(channel)}
              className={cn(
                cardActionClass,
                "border-primary/35 text-foreground hover:border-primary/70",
              )}
            >
              {joining ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Joining…
                </>
              ) : full ? (
                "Room full"
              ) : (
                <>
                  <Mic className="size-4" /> Join channel
                </>
              )}
            </button>
          ))}
      </div>
    </article>
  );
}
