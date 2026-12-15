import { useMemo } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Mic, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/Reveal";
import { ChannelCard } from "@/components/ChannelCard";
import { useAuth } from "@/hooks/useAuth";
import { useJoinPublicChannel } from "@/hooks/useJoinPublicChannel";
import { useLiveChannelCounts } from "@/hooks/useLiveChannelCounts";
import { useMyChannelIds } from "@/hooks/useMyChannelIds";
import { supabase } from "@/integrations/supabase/client";
import { cardActionClass } from "@/lib/cardStyles";
import { cn } from "@/lib/utils";

const LANDING_MAX = 6;
const SKELETON_COUNT = 4;

/** Landing page section: the public channels people have created, live. */
export function LiveGroups() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;

  // Public channels anyone can see, signed in or not (served by the list_public_channels function).
  const channelsQuery = useQuery({
    queryKey: ["landing-public-channels"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_public_channels", { _limit: LANDING_MAX });
      if (error) throw error;
      return data;
    },
    refetchInterval: 20_000, // channels appear and disappear without a reload
    staleTime: 15_000,
    retry: 1,
    retryDelay: 600,
  });

  const memberships = useMyChannelIds(userId);
  const joinedIds = useMemo(() => new Set(memberships.data ?? []), [memberships.data]);
  const joinPublic = useJoinPublicChannel(userId);
  const liveCounts = useLiveChannelCounts(userId); // live presence needs a signed-in session

  const channels = channelsQuery.data ?? [];
  const loading = channelsQuery.isPending;
  const failed = channelsQuery.isError;

  return (
    <section id="live" className="grain relative border-y border-border/60 bg-surface/20">
      <div className="scanlines pointer-events-none absolute inset-0 opacity-25" />
      <div className="relative mx-auto w-full max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">Live right now</p>
          <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-[2.75rem]">
            Rooms already on air
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            Public channels with people in the room right now. Tune into one, or start your own and
            it shows up here while you&apos;re on air.
          </p>
        </Reveal>

        <div className="mt-14">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2" aria-hidden="true">
              {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
                <div key={i} className="card-premium h-[26rem] animate-pulse rounded-2xl" />
              ))}
            </div>
          ) : channels.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2">
              {channels.map((c, i) => (
                <Reveal key={c.id} delay={i * 90}>
                  <ChannelCard
                    channel={c}
                    joined={joinedIds.has(c.id)}
                    joining={joinPublic.isPending && joinPublic.variables?.id === c.id}
                    liveCount={Math.max(userId ? (liveCounts[c.id] ?? 0) : 0, c.live_count)}
                    onJoin={(ch) => joinPublic.mutate(ch)}
                    onEnter={(ch) => void navigate({ to: "/channel", search: { id: ch.id } })}
                    action={
                      userId ? undefined : (
                        <Link
                          to="/login"
                          className={cn(
                            cardActionClass,
                            "border-primary/35 text-foreground hover:border-primary/70",
                          )}
                        >
                          <Mic className="size-4" /> Sign in to join
                        </Link>
                      )
                    }
                  />
                </Reveal>
              ))}
            </div>
          ) : (
            <Reveal>
              <div className="card-premium flex flex-col items-center gap-5 rounded-2xl px-6 py-16 text-center">
                <span className="flex size-12 items-center justify-center rounded-full border border-primary/40 text-primary">
                  <Radio className="size-5" />
                </span>
                <div>
                  <h3 className="font-serif text-2xl tracking-tight">
                    {failed ? "Couldn't load channels right now" : "Nothing on air yet"}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                    {failed
                      ? "Check your connection and try again."
                      : "A public channel appears here while people are in its room, and goes quiet when everyone leaves. Be the first to open one."}
                  </p>
                </div>
                {failed ? (
                  <Button variant="quiet" onClick={() => void channelsQuery.refetch()}>
                    Try again
                  </Button>
                ) : (
                  <Button asChild variant="hero">
                    <Link to={userId ? "/create-channel" : "/login"}>
                      {userId ? "Create a channel" : "Create your handle to start one"}
                    </Link>
                  </Button>
                )}
              </div>
            </Reveal>
          )}
        </div>

        {channels.length > 0 && (
          <Reveal delay={200}>
            <div className="mt-12 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              {userId ? (
                <>
                  <Button asChild variant="hero" size="lg">
                    <Link to="/create-channel">Create a channel</Link>
                  </Button>
                  <Button asChild variant="quiet" size="lg">
                    <Link to="/discover">Browse all channels</Link>
                  </Button>
                </>
              ) : (
                <Button asChild variant="hero" size="lg">
                  <Link to="/login">Create your handle to join in</Link>
                </Button>
              )}
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}
