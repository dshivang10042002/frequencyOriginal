import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Plus, Radio, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PagePlaceholder } from "@/components/PagePlaceholder";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { PresenceList } from "@/components/PresenceList";
import { VoicePanel } from "@/components/voice/VoicePanel";
import { Reveal } from "@/components/Reveal";
import { useAuth } from "@/hooks/useAuth";
import { useChannelHeartbeat } from "@/hooks/useChannelHeartbeat";
import { useChannelPresence } from "@/hooks/useChannelPresence";
import { useVoiceChannel } from "@/hooks/useVoiceChannel";
import { supabase } from "@/integrations/supabase/client";
import { languageLabel, topicLabel, type Channel } from "@/lib/channels";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/channel")({
  validateSearch: (search: Record<string, unknown>): { id?: string } =>
    typeof search["id"] === "string" ? { id: search["id"] } : {},
  head: () => ({
    meta: [
      { title: "Channel Room — Frequency" },
      {
        name: "description",
        content: "The live room: tap to talk, chat, and see who is on air in real time.",
      },
      { property: "og:title", content: "Channel Room — Frequency" },
      {
        property: "og:description",
        content: "Tap to talk and see who is on air in real time.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChannelPage,
});

function ChannelPage() {
  const { id } = Route.useSearch();
  return id ? <ChannelRoom channelId={id} /> : <MyChannels />;
}

/** /channel with no id: start a new channel, or open one of your channels that is still open. */
function MyChannels() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["my-channels", user?.id],
    enabled: !!user,
    refetchOnMount: "always",
    refetchInterval: 30_000, // channels close when everyone has left
    queryFn: async () => {
      await supabase.rpc("sweep_channels"); // clear out channels that have closed (cheap, throttled)
      const { data: rows, error } = await supabase
        .from("channel_members")
        .select("channel_id")
        .eq("user_id", user!.id)
        .eq("is_banned", false);
      if (error) throw error;
      const ids = rows.map((r) => r.channel_id);
      if (ids.length === 0) return [] as Channel[];
      const { data, error: err } = await supabase.from("channels").select("*").in("id", ids);
      if (err) throw err;
      return data as Channel[];
    },
  });
  const channels = q.data ?? [];

  return (
    <PagePlaceholder
      eyebrow="Channels"
      title="Your channels"
      description="Start a new channel, or step back into one that's still open."
    >
      <div className="space-y-10">
        <section
          aria-labelledby="create-channel-heading"
          className="flex flex-col gap-5 rounded-xl border border-primary/25 bg-primary/5 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="eyebrow">Create a new channel</p>
            <h2 id="create-channel-heading" className="mt-2 font-serif text-2xl tracking-tight">
              Start a room of your own
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Pick a name, a language and a topic. Your channel goes on air while people are in the
              room, and closes when everyone has left.
            </p>
          </div>
          <Button asChild variant="hero" size="lg" className="shrink-0">
            <Link to="/create-channel">
              <Plus className="size-4" /> Create a new channel
            </Link>
          </Button>
        </section>

        <section aria-labelledby="open-channels-heading">
          <p id="open-channels-heading" className="eyebrow">
            Open channels
          </p>
          {q.isLoading ? (
            <div className="flex justify-center py-8 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
            </div>
          ) : channels.length === 0 ? (
            <div className="flex flex-col items-start gap-4 py-6">
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                You&apos;re not in any open channels right now. A channel closes once everyone has
                left it, so only live ones show up here.
              </p>
              <Button asChild variant="quiet">
                <Link to="/discover">Browse channels on Discover</Link>
              </Button>
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-border/60">
              {channels.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-serif text-lg">{c.name}</p>
                    <p className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Radio className="size-3" /> {c.frequency_code ?? "—"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3" /> {c.member_count}
                      </span>
                      {c.is_private && <span>Private</span>}
                    </p>
                  </div>
                  <Button asChild variant="quiet">
                    <Link to="/channel" search={{ id: c.id }}>
                      Enter
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PagePlaceholder>
  );
}

function ChannelRoom({ channelId }: { channelId: string }) {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const userId = user?.id ?? null;

  const channelQuery = useQuery({
    queryKey: ["channel", channelId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("channels")
        .select("*")
        .eq("id", channelId)
        .maybeSingle();
      if (error) throw error;
      return (data as Channel | null) ?? null;
    },
  });

  const membershipQuery = useQuery({
    queryKey: ["membership", channelId, userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("channel_members")
        .select("role,is_banned")
        .eq("channel_id", channelId)
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const channel = channelQuery.data ?? null;
  const isMember = !!membershipQuery.data && !membershipQuery.data.is_banned;

  // Puts a public channel on air (landing page, live counts) for as long as the room is open.
  useChannelHeartbeat({ channelId, enabled: !!channel && isMember });

  const { members, connected } = useChannelPresence({
    channelId,
    isPrivate: channel?.is_private ?? true, // private until proven public: never leak to the lobby
    userId,
    name: profile?.display_name || profile?.username || "Member",
    avatarPath: profile?.avatar_url ?? null,
    enabled: !!channel && isMember,
  });

  const isDuo = channel?.is_duo ?? false;
  const chatOnly = isDuo && channel?.duo_mode === "chat"; // a text-only Duo: no microphone, no voice connection
  const [hadPartner, setHadPartner] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (isDuo && members.length >= 2) setHadPartner(true);
  }, [isDuo, members.length]);
  const partnerAway = isDuo && hadPartner && members.length < 2;

  // Duo rooms are temporary: leaving removes you, and the last person out deletes the channel.
  const leaveDuo = async () => {
    if (leaving) return;
    setLeaving(true);
    const { error } = await supabase.functions.invoke("duo-match", {
      body: { action: "leave", channel_id: channelId },
    });
    if (error) {
      setLeaving(false);
      toast.error("Couldn't leave the Duo. Try again.");
      return;
    }
    void navigate({ to: "/duo" });
  };

  // Voice only starts once we know the user is a non-banned member.
  const voice = useVoiceChannel({
    channelId,
    userId,
    enabled: !!channel && isMember && !chatOnly,
  });

  if (channelQuery.isLoading || membershipQuery.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-32 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Tuning in…
      </div>
    );
  }

  if (!channel || !isMember) {
    return (
      <PagePlaceholder
        eyebrow="Live room"
        title={channel ? "Join this frequency first." : "No signal here."}
        description={
          channel
            ? "You need to be a member of this channel to see who is on air."
            : "That channel doesn't exist, or you don't have access to it."
        }
      >
        <Button variant="hero" onClick={() => navigate({ to: "/discover" })}>
          Back to Discover
        </Button>
      </PagePlaceholder>
    );
  }

  const onlineCount = members.filter((m) => m.status === "online").length;
  const topic = topicLabel(channel.topic_tag);

  return (
    <section className="grain bg-hero-glow relative">
      <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <Reveal>
          <Link
            to={isDuo ? "/duo" : "/discover"}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" /> {isDuo ? "Duo" : "Discover"}
          </Link>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="panel-instrument flex items-center gap-2 rounded-full px-3 py-1.5">
              {isDuo ? (
                <Users className="size-3.5 text-primary" />
              ) : (
                <Radio className="size-3.5 text-primary" />
              )}
              <span className="font-serif text-sm text-primary">
                {isDuo
                  ? chatOnly
                    ? "Duo · Chat"
                    : "Duo · Voice"
                  : (channel.frequency_code ?? "—")}
              </span>
            </div>
            {!isDuo && (
              <span className="text-xs text-muted-foreground">
                {languageLabel(channel.language)}
                {topic ? ` · ${topic}` : ""}
              </span>
            )}
            {isDuo && (
              <Button
                variant="quiet"
                size="sm"
                className="ml-auto"
                onClick={() => void leaveDuo()}
                disabled={leaving}
              >
                {leaving && <Loader2 className="mr-2 size-3.5 animate-spin" />}
                Leave Duo
              </Button>
            )}
          </div>
          <h1 className="mt-5 font-serif text-4xl leading-[1.08] tracking-tight sm:text-5xl">
            {channel.name}
          </h1>
          {channel.description && (
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
              {channel.description}
            </p>
          )}
          {partnerAway && (
            <p className="mt-4 text-sm text-amber-500" role="status">
              Your match isn&apos;t in the {chatOnly ? "chat" : "room"} right now. Leave to find
              someone new, or wait for them to come back.
            </p>
          )}
        </Reveal>

        <div
          className={cn(
            "mt-2 grid gap-8 lg:items-start",
            chatOnly
              ? "lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]"
              : "lg:grid-cols-[minmax(0,1fr)_380px]",
          )}
        >
          <div className={cn("min-w-0", chatOnly && "order-2 lg:order-1")}>
            {!chatOnly && (
              <Reveal delay={60}>
                <VoicePanel voice={voice} />
              </Reveal>
            )}

            <Reveal delay={120}>
              <div className="card-premium mt-10 rounded-2xl p-6 sm:p-8">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="eyebrow">{chatOnly ? "In this chat" : "On air now"}</p>
                    <p className="mt-2 font-serif text-2xl tracking-tight" aria-live="polite">
                      {members.length} {chatOnly ? "here" : "live"}
                      {!chatOnly && (
                        <span className="ml-2 text-sm font-sans text-muted-foreground">
                          {onlineCount} online · {members.length - onlineCount} idle
                        </span>
                      )}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs",
                      connected
                        ? "border-emerald-500/40 text-emerald-500"
                        : "border-border/70 text-muted-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        connected ? "bg-emerald-500" : "bg-muted-foreground/50",
                      )}
                    />
                    {connected ? "Connected" : "Connecting…"}
                  </span>
                </div>
                <div className="mt-4">
                  <PresenceList
                    members={members}
                    selfId={userId}
                    liveMicIds={chatOnly ? undefined : voice.liveMics}
                    speakingIds={chatOnly ? undefined : voice.activeSpeakers}
                  />
                </div>
              </div>
            </Reveal>
          </div>

          <Reveal delay={90} className={chatOnly ? "order-1 lg:order-2" : undefined}>
            <div className="mt-10 lg:sticky lg:top-24">
              <ChatPanel channelId={channelId} userId={userId} enabled={!!channel && isMember} />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
