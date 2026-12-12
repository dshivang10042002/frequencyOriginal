import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Radio, Search, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Reveal } from "@/components/Reveal";
import { ChannelCard } from "@/components/ChannelCard";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLiveChannelCounts } from "@/hooks/useLiveChannelCounts";
import { LANGUAGES, TOPICS, type Channel } from "@/lib/channels";

export const Route = createFileRoute("/discover")({
  head: () => ({
    meta: [
      { title: "Discover Live Voice Channels — Frequency" },
      {
        name: "description",
        content:
          "Browse live push-to-talk channels by language, city and interest. Hindi, Tamil, Bengali, Marathi and more — or join instantly with a frequency code.",
      },
      { property: "og:title", content: "Discover Live Voice Channels — Frequency" },
      {
        property: "og:description",
        content: "Browse live push-to-talk channels by language and topic, or join with a code.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscoverPage,
});

type JoinResult = {
  status: string;
  channel_id?: string;
  name?: string;
  frequency_code?: string;
};

function DiscoverPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const signedIn = !!session;
  const userId = session?.user?.id ?? null;

  const liveCounts = useLiveChannelCounts(userId);

  const openRoom = (id?: string) =>
    navigate(id ? { to: "/channel", search: { id } } : { to: "/channel" });

  const [code, setCode] = useState("");
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState<string>("all");
  const [topic, setTopic] = useState<string>("all");

  const channelsQuery = useQuery({
    queryKey: ["channels", "public"],
    enabled: signedIn,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("channels")
        .select("*")
        .eq("is_private", false)
        .order("member_count", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(120);
      if (error) throw error;
      return data as Channel[];
    },
  });

  const membershipQuery = useQuery({
    queryKey: ["my-channel-ids", userId],
    enabled: signedIn,
    queryFn: async () => {
      if (!userId) throw new Error("Sign in to view your channel memberships.");
      const { data, error } = await supabase
        .from("channel_members")
        .select("channel_id")
        .eq("user_id", userId)
        .eq("is_banned", false);
      if (error) throw error;
      return data.map((r) => r.channel_id);
    },
  });

  const joinedIds = useMemo(() => new Set(membershipQuery.data ?? []), [membershipQuery.data]);

  const joinByCode = useMutation({
    mutationFn: async (value: string) => {
      const { data, error } = await supabase.rpc("join_channel_by_code", { _code: value });
      if (error) throw error;
      return data as unknown as JoinResult;
    },
    onSuccess: (result) => {
      if (result.status === "joined") {
        toast.success(`Tuned in to ${result.name} · ${result.frequency_code}`);
        setCode("");
        queryClient.invalidateQueries({ queryKey: ["channels"] });
        queryClient.invalidateQueries({ queryKey: ["my-channel-ids"] });
        openRoom(result.channel_id);
        return;
      }
      if (result.status === "already_member") {
        toast.info(`You're already on ${result.name}.`);
        setCode("");
        openRoom(result.channel_id);
        return;
      }
      if (result.status === "not_found") toast.error("No channel on that frequency code.");
      else if (result.status === "banned") toast.error("You can't join this channel.");
      else if (result.status === "full") toast.error("That room is full right now.");
      else toast.error("Couldn't join that channel.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const joinPublic = useMutation({
    mutationFn: async (channel: Channel) => {
      if (!userId) throw new Error("Sign in to join a channel.");
      const { error } = await supabase
        .from("channel_members")
        .insert({ channel_id: channel.id, user_id: userId, role: "member" });
      if (error) throw error;
      return channel;
    },
    onSuccess: (channel) => {
      toast.success(`Tuned in to ${channel.name} · ${channel.frequency_code}`);
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      queryClient.invalidateQueries({ queryKey: ["my-channel-ids"] });
      navigate({ to: "/channel", search: { id: channel.id } });
    },
    onError: (e: Error) => toast.error(e.message || "Couldn't join that channel."),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (channelsQuery.data ?? []).filter((c) => {
      if (language !== "all" && c.language !== language) return false;
      if (topic !== "all" && c.topic_tag !== topic) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.description ?? "").toLowerCase().includes(q) ||
        (c.frequency_code ?? "").toLowerCase().includes(q)
      );
    });
  }, [channelsQuery.data, language, topic, search]);

  return (
    <>
      {/* ---------- Header + join by code ---------- */}
      <section className="grain bg-hero-glow relative border-b border-border/60">
        <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <Reveal>
            <p className="eyebrow">Home · Discover</p>
            <h1 className="mt-5 font-serif text-4xl leading-[1.06] tracking-tight sm:text-5xl">
              Every conversation,
              <br />
              <span className="text-gradient-amber italic">on its own frequency.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground">
              Tune into a live room by language or interest — or punch in a frequency code someone
              shared with you.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="hero">
                <Link to="/create-channel">
                  <Plus className="size-4" /> Create a channel
                </Link>
              </Button>
              <Button asChild variant="quiet">
                <Link to="/duo">
                  <Users className="size-4" /> Find a Duo Match
                </Link>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <form
              className="card-premium space-y-4 p-6"
              onSubmit={(e) => {
                e.preventDefault();
                if (!signedIn) {
                  navigate({ to: "/login" });
                  return;
                }
                const value = code.trim();
                if (!value) return;
                joinByCode.mutate(value);
              }}
            >
              <div className="flex items-center gap-2">
                <Radio className="size-4 text-primary" />
                <p className="font-serif text-lg tracking-tight">Join by frequency code</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="code">Frequency code</Label>
                <Input
                  id="code"
                  value={code}
                  placeholder="88.5"
                  autoComplete="off"
                  maxLength={40}
                  onChange={(e) => setCode(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Works for private rooms too — the code is the invite.
                </p>
              </div>
              <Button
                type="submit"
                variant="hero"
                className="w-full"
                disabled={joinByCode.isPending || (signedIn && !code.trim())}
              >
                {joinByCode.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Tuning in…
                  </>
                ) : signedIn ? (
                  "Tune in"
                ) : (
                  "Sign in to tune in"
                )}
              </Button>
            </form>
          </Reveal>
        </div>
      </section>

      {/* ---------- Browse ---------- */}
      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow">Public channels</p>
            <h2 className="mt-4 font-serif text-2xl tracking-tight sm:text-3xl">
              Rooms open to everyone
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-3 lg:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search rooms"
                className="pl-9"
                aria-label="Search channels"
              />
            </div>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger aria-label="Filter by language">
                <SelectValue placeholder="All languages" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All languages</SelectItem>
                {LANGUAGES.map((l) => (
                  <SelectItem key={l.value} value={l.value}>
                    {l.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={topic} onValueChange={setTopic}>
              <SelectTrigger aria-label="Filter by topic">
                <SelectValue placeholder="All topics" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All topics</SelectItem>
                {TOPICS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-10">
          {!signedIn && !loading ? (
            <div className="card-premium rounded-2xl p-10 text-center">
              <p className="font-serif text-xl tracking-tight">Sign in to see who's on air</p>
              <p className="mx-auto mt-3 max-w-sm text-sm text-muted-foreground">
                Public channels are open to every Frequency member. Verify your number and you're
                in.
              </p>
              <Button asChild variant="hero" className="mt-6">
                <Link to="/login">Join the Frequency</Link>
              </Button>
            </div>
          ) : channelsQuery.isLoading || loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Scanning the band…
            </div>
          ) : channelsQuery.isError ? (
            <p className="py-16 text-center text-sm text-destructive">
              Couldn't load channels. Try refreshing.
            </p>
          ) : filtered.length === 0 ? (
            <div className="card-premium rounded-2xl p-10 text-center">
              <p className="font-serif text-xl tracking-tight">Nothing on this band yet</p>
              <p className="mx-auto mt-3 max-w-sm text-sm text-muted-foreground">
                No public rooms match these filters. Open one and be the first voice on it.
              </p>
              <Button asChild variant="hero" className="mt-6">
                <Link to="/create-channel">
                  <Plus className="size-4" /> Create a channel
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((c) => (
                <ChannelCard
                  key={c.id}
                  channel={c}
                  joined={joinedIds.has(c.id)}
                  joining={joinPublic.isPending && joinPublic.variables?.id === c.id}
                  onJoin={(channel) => joinPublic.mutate(channel)}
                  onEnter={(channel) => navigate({ to: "/channel", search: { id: channel.id } })}
                  liveCount={liveCounts[c.id] ?? 0}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
