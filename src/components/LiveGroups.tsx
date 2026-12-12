import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Mic, Radio, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/Reveal";
import { ChannelCard } from "@/components/ChannelCard";
import { ChannelWaveform } from "@/components/ChannelWaveform";
import { useAuth } from "@/hooks/useAuth";
import { useJoinPublicChannel } from "@/hooks/useJoinPublicChannel";
import { useLiveChannelCounts } from "@/hooks/useLiveChannelCounts";
import { useMyChannelIds } from "@/hooks/useMyChannelIds";
import { supabase } from "@/integrations/supabase/client";
import { cardActionClass } from "@/lib/cardStyles";
import { cn } from "@/lib/utils";

type Group = {
  id: string;
  name: string;
  language: string;
  topic: string;
  listeners: number;
  speakers: string[];
};

const GROUPS: Group[] = [
  {
    id: "mumbai-local",
    name: "Mumbai Local 8:40",
    language: "Hindi / Marathi",
    topic: "Commute banter, traffic calls, chai stops",
    listeners: 214,
    speakers: ["Rhea", "Imran", "Sagar"],
  },
  {
    id: "chennai-night",
    name: "Chennai Night Shift",
    language: "Tamil",
    topic: "Late shift crew, music requests, quiet company",
    listeners: 96,
    speakers: ["Divya", "Karthik"],
  },
  {
    id: "delhi-cricket",
    name: "Cricket Corner",
    language: "Hindi",
    topic: "Ball-by-ball reactions with total strangers",
    listeners: 431,
    speakers: ["Aman", "Pooja", "Vikram"],
  },
  {
    id: "startup-adda",
    name: "Startup Adda",
    language: "English / Bengali",
    topic: "Founders trading notes before standup",
    listeners: 128,
    speakers: ["Ankita", "Soumya"],
  },
];

function GroupCard({
  group,
  index,
  demoChip = false,
}: {
  group: Group;
  index: number;
  /** show a muted DEMO chip instead of LIVE (used when real channels are shown next to demos) */
  demoChip?: boolean;
}) {
  const [speakerIndex, setSpeakerIndex] = useState(0);
  const [onAir, setOnAir] = useState(false);
  const [holding, setHolding] = useState(false);
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    const cycle = window.setInterval(
      () => {
        setOnAir((v) => {
          if (v) return false;
          setSpeakerIndex((s) => (s + 1) % group.speakers.length);
          return true;
        });
      },
      2200 + index * 350,
    );
    return () => window.clearInterval(cycle);
  }, [group.speakers.length, index]);

  const speaking = holding || onAir;
  const speakerName = holding ? "You" : group.speakers[speakerIndex];

  return (
    <article className="card-premium group h-full overflow-hidden rounded-2xl p-6 transition-all duration-500 hover:-translate-y-1 hover:border-primary/50">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{group.language}</p>
          <h3 className="mt-2 font-serif text-xl tracking-tight">{group.name}</h3>
        </div>
        {demoChip ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/70 px-2.5 py-1 text-[0.65rem] tracking-wide text-muted-foreground">
            DEMO
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/30 px-2.5 py-1 text-[0.65rem] tracking-wide text-primary">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
            </span>
            LIVE
          </span>
        )}
      </div>

      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{group.topic}</p>

      <div className="mt-5 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Users className="size-3.5" /> {group.listeners} listening
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Radio className="size-3.5" /> {group.speakers.length + 1} on mic
        </span>
      </div>

      <div className="panel-instrument mt-5 rounded-xl border border-border p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs tracking-wide text-muted-foreground">
            {speaking ? (
              <span className="text-primary">{speakerName} is speaking…</span>
            ) : (
              "Channel open — nobody on air"
            )}
          </p>
        </div>
        <div className="mt-3">
          <ChannelWaveform active={speaking} />
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button
          type="button"
          aria-label={`Hold to talk in ${group.name}`}
          onPointerDown={() => {
            setHolding(true);
            setJoined(true);
          }}
          onPointerUp={() => setHolding(false)}
          onPointerLeave={() => setHolding(false)}
          onPointerCancel={() => setHolding(false)}
          className={cn(
            "inline-flex flex-1 select-none items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-sm tracking-wide transition-all duration-300",
            holding
              ? "border-primary bg-primary/20 text-primary shadow-glow scale-[0.98]"
              : "border-primary/35 text-foreground hover:border-primary/70",
          )}
        >
          <Mic className="size-4" />
          {holding ? "You're on air" : joined ? "Hold to talk again" : "Hold to talk"}
        </button>
        <Button asChild variant="quiet" size="sm">
          <Link to="/channel">Join</Link>
        </Button>
      </div>
    </article>
  );
}

const LANDING_SLOTS = 4; // cards shown at minimum: real channels first, demos fill the rest
const LANDING_MAX = 6;

export function LiveGroups() {
  const sectionRef = useRef<HTMLElement>(null);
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
    refetchInterval: 30_000, // new channels show up without a reload
    staleTime: 15_000,
    retry: 1, // if the list can't load, fall back to the demo cards quickly instead of showing skeletons
    retryDelay: 600,
  });

  const memberships = useMyChannelIds(userId);
  const joinedIds = useMemo(() => new Set(memberships.data ?? []), [memberships.data]);
  const joinPublic = useJoinPublicChannel(userId);
  const liveCounts = useLiveChannelCounts(userId); // live presence needs a signed-in session

  const real = channelsQuery.data ?? [];
  const demos = GROUPS.slice(0, Math.max(0, LANDING_SLOTS - real.length));
  const hasReal = real.length > 0;
  const loading = channelsQuery.isPending;

  return (
    <section
      ref={sectionRef}
      id="live"
      className="grain relative border-y border-border/60 bg-surface/20"
    >
      <div className="scanlines pointer-events-none absolute inset-0 opacity-25" />
      <div className="relative mx-auto w-full max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">{hasReal ? "Live right now" : "Live right now — demo"}</p>
          <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-[2.75rem]">
            Rooms already on air
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            {hasReal
              ? "Public channels created by people on Frequency. Tune into one, or start your own and it shows up here for everyone."
              : "This is a taste of the real thing. Press and hold the mic on any room to feel the walkie-talkie rhythm — one voice at a time, release to listen."}
          </p>
        </Reveal>

        <div className="mt-14 grid gap-6 sm:grid-cols-2">
          {loading ? (
            Array.from({ length: LANDING_SLOTS }).map((_, i) => (
              <div
                key={i}
                className="card-premium h-[26rem] animate-pulse rounded-2xl"
                aria-hidden="true"
              />
            ))
          ) : (
            <>
              {real.map((c, i) => (
                <Reveal key={c.id} delay={i * 90}>
                  <ChannelCard
                    channel={c}
                    joined={joinedIds.has(c.id)}
                    joining={joinPublic.isPending && joinPublic.variables?.id === c.id}
                    liveCount={userId ? (liveCounts[c.id] ?? 0) : undefined}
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
              {demos.map((g, i) => (
                <Reveal key={g.id} delay={(real.length + i) * 90}>
                  <GroupCard group={g} index={real.length + i} demoChip={hasReal} />
                </Reveal>
              ))}
            </>
          )}
        </div>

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
                <Link to="/login">
                  {hasReal
                    ? "Create your handle to join in"
                    : "Create your handle to speak for real"}
                </Link>
              </Button>
            )}
            {(demos.length > 0 || !hasReal) && !loading && (
              <p className="text-xs text-muted-foreground">
                {hasReal
                  ? "Cards marked DEMO are simulated — no audio is recorded or transmitted."
                  : "Demo rooms are simulated — no audio is recorded or transmitted."}
              </p>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
