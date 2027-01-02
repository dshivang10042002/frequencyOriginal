import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FocusCircles } from "@/components/ambient/FocusCircles";
import type { Exam, Stroke } from "@/components/ambient/StudyTools";
import type { Sync } from "@/components/ambient/YouTubeSync";
import type { Round } from "@/components/ambient/MusicGames";
import type { Poll } from "@/components/ambient/NextPoll";
import { MusicRoom } from "@/components/ambient/MusicRoom";
import { StudyRoom } from "@/components/ambient/StudyRoom";
import { Arena } from "@/components/ambient/Arena";
import { photoUrl, Scene } from "@/components/ambient/Scene";
import { AmbientVoice } from "@/components/AmbientVoice";
import { CustomRooms, HostBar, type CustomRoom } from "@/components/CustomRooms";
import { SafetyActions } from "@/components/people/SafetyActions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/world")({ component: WorldPage });

const WORLDS = {
  study: { label: "Study Together", emoji: "📚", line: "Focus with others around you", mood: "Mostly quiet · focus timer", sky: "from-[#0f2e2a] via-[#174a40] to-[#2f6b55]" },
  chill: { label: "Chill Lounge", emoji: "🌅", line: "Company without pressure", mood: "Relaxed · soft sound", sky: "from-[#3b1d3f] via-[#8a3f55] to-[#e08a5b]" },
  night: { label: "Night Owls", emoji: "🌙", line: "Talk a little, or just be here", mood: "Late-night · low-key", sky: "from-[#05081c] via-[#141c48] to-[#34407a]" },
  gaming: { label: "Gaming Lounge", emoji: "🎮", line: "Quick quiz, live scores", mood: "Playful · quiz", sky: "from-[#160f38] via-[#35207a] to-[#6b3fc4]" },
  music: { label: "Music Corner", emoji: "🎧", line: "Arijit and KK on tap", mood: "Pick your own track", sky: "from-[#071a33] via-[#0d3b66] to-[#1b7a8c]" },
} as const;
type World = keyof typeof WORLDS;

const STATUSES = ["Quiet", "Listening", "Open to talk", "Focusing", "Taking a break"];
const ICONS = ["🤫", "👂", "💬", "🎯", "☕"];
const REACTIONS = ["❤️", "😂", "🔥", "👏"];
const PROMPTS = ["What made you smile today?", "What are you working on?", "Which song is stuck in your head?", "What would make tonight better?"];

type Member = { id: string; name: string; status: string; score: number | null; goal?: string };

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  return now;
}

function WorldPage() {
  const [world, setWorld] = useState<World | null>(null);
  const [custom, setCustom] = useState<CustomRoom | null>(null);
  const enter = (r: CustomRoom) => { setCustom(r); setWorld(r.category as World); };
  const leave = () => { setWorld(null); setCustom(null); };
  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-5 px-4 py-6">
      {world ? (
        <>
          <button type="button" onClick={leave} className="text-sm text-muted-foreground hover:text-foreground">
            ← Leave room
          </button>
          <Room key={custom?.id ?? world} world={world} custom={custom} onClosed={leave} />
        </>
      ) : (
        <>
          <Discovery onEnter={setWorld} />
          <FocusCircles onEnter={enter} />
          <CustomRooms onEnter={enter} />
        </>
      )}
    </main>
  );
}

function Discovery({ onEnter }: { onEnter: (w: World) => void }) {
  const [counts, setCounts] = useState<Partial<Record<World, number>>>({});
  useEffect(() => {
    // listen only: looking at the list does not make you visible
    const channels = (Object.keys(WORLDS) as World[]).map((w) => {
      const ch = supabase.channel(`world:${w}`, { config: { private: true } });
      ch.on("presence", { event: "sync" }, () =>
        setCounts((c) => ({ ...c, [w]: Object.keys(ch.presenceState()).length })),
      ).subscribe();
      return ch;
    });
    return () => channels.forEach((ch) => void supabase.removeChannel(ch));
  }, []);

  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <>
      <header className="relative flex min-h-64 flex-col justify-end overflow-hidden rounded-[2rem] p-6 text-white sm:min-h-80 sm:p-10">
        <Scene type="night" />
        <div className="relative space-y-2">
          <p className="w-fit rounded-full bg-white/15 px-3 py-1 text-xs backdrop-blur">
            <span className="mr-2 inline-block size-2 rounded-full bg-emerald-400" />{total} in Ambient now
          </p>
          <h1 className="font-serif text-5xl sm:text-7xl">Be here, together.</h1>
          <p className="max-w-md text-white/80">Find your space. Talk if you want, stay quiet if you don’t.</p>
        </div>
      </header>
      <div className="grid gap-4 sm:grid-cols-6">
        {(Object.keys(WORLDS) as World[]).map((w, n) => (
          <button key={w} type="button" onClick={() => onEnter(w)}
            className={`group relative flex min-h-64 flex-col justify-between overflow-hidden rounded-3xl p-5 text-left text-white shadow-xl ${n < 2 ? "sm:col-span-3" : "sm:col-span-2"}`}>
            <img src={photoUrl(w, 900)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-110" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/20" />
            <span className="relative w-fit self-end rounded-full bg-black/50 px-3 py-1 text-xs backdrop-blur">{counts[w] ?? 0} here</span>
            <span className="relative">
              <span className="block font-serif text-3xl">{WORLDS[w].label}</span>
              <span className="block text-sm text-white/80">{WORLDS[w].line}</span>
              <span className="mt-3 inline-block rounded-full bg-white px-4 py-1.5 text-sm font-medium text-black">Enter</span>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

function Room({ world, custom, onClosed }: { world: World; custom: CustomRoom | null; onClosed: () => void }) {
  const roomId = custom?.id ?? world;
  const [me, setMe] = useState<{ id: string; name: string } | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [status, setStatus] = useState(STATUSES[0]!);
  const [score, setScore] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [stream, setStream] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [exam, setExam] = useState<Exam | null>(null);
  const [sync, setSync] = useState<Sync | null>(null);
  const ownerRef = useRef(custom?.owner_id);
  const [round, setRound] = useState<Round | null>(null);
  const [votes, setVotes] = useState<Record<string, number>>({});
  const roundId = useRef(0);
  const [poll, setPoll] = useState<Poll | null>(null);
  const [pollVotes, setPollVotes] = useState<Record<string, number>>({});
  const pollId = useRef(0);
  const [queueVersion, setQueueVersion] = useState(0);
  const [goal, setGoal] = useState("");
  const [joined, setJoined] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const names = useRef(new Map<string, string>());
  const blockedRef = useRef<string[]>([]);
  const [chat, setChat] = useState<{ key: string; from: string; text: string }[]>([]);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      const [p, b] = await Promise.all([
        supabase.from("profiles").select("display_name,username").eq("id", data.user.id).maybeSingle(),
        supabase.rpc("blocked_ids"),
      ]);
      blockedRef.current = b.data ?? [];
      setBlocked(blockedRef.current);
      setMe({ id: data.user.id, name: p.data?.display_name || p.data?.username || "Member" });
    })();
  }, []);

  useEffect(() => {
    if (!me) return;
    let cancelled = false;
    let ch: ReturnType<typeof supabase.channel>;
    void (async () => {
    // drop the lobby listener for this room before joining it
    for (const old of supabase.getChannels())
      if (old.topic === `realtime:world:${roomId}`) await supabase.removeChannel(old);
    if (cancelled) return;
    ch = supabase.channel(`world:${roomId}`, {
      config: { private: true, presence: { key: me.id } },
    });
    channel.current = ch;
    ch.on("presence", { event: "sync" }, () => {
      const list = Object.entries(ch.presenceState<Omit<Member, "id">>()).map(([id, m]) => ({ ...m[m.length - 1]!, id }));
      list.forEach((m) => names.current.set(m.id, m.name));
      setMembers(list);
    })
      .on("broadcast", { event: "wave" }, ({ payload }) => {
        if (payload.to === me.id && !blockedRef.current.includes(payload.from))
          toast(`${names.current.get(payload.from) ?? "Someone"} waved at you 👋`);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "ambient_messages", filter: `room=eq.${roomId}` },
        ({ new: m }) => setChat((c) => [...c.slice(-49), { key: String(m['id']), from: String(m['user_id']), text: String(m['content']) }]))
      .on("broadcast", { event: "board" }, ({ payload }) =>
        setStrokes((s) => (payload.clear ? [] : [...s.slice(-399), { from: String(payload.from), points: String(payload.points).slice(0, 4000) }])))
      .on("broadcast", { event: "exam" }, ({ payload }) => {
        if (Array.isArray(payload.options) && !blockedRef.current.includes(payload.from)) setExam(payload as Exam);
      })
      .on("broadcast", { event: "sync" }, ({ payload }) => {
        // in hosted rooms only the host is followed
        if (blockedRef.current.includes(payload.from) || (ownerRef.current && payload.from !== ownerRef.current)) return;
        setSync({ ...(payload as Sync), at: Date.now() });
      })
      .on("broadcast", { event: "game" }, ({ payload }) => {
        if (blockedRef.current.includes(payload.from) || !Array.isArray(payload.options)) return;
        roundId.current = payload.id;
        setRound(payload as Round);
        setVotes({});
      })
      .on("broadcast", { event: "gamevote" }, ({ payload }) => {
        if (payload.id === roundId.current) setVotes((v) => ({ ...v, [String(payload.from)]: Number(payload.choice) }));
      })
      .on("broadcast", { event: "next" }, ({ payload }) => {
        if (blockedRef.current.includes(payload.from) || (ownerRef.current && payload.from !== ownerRef.current)) return;
        const next = Array.isArray(payload.options) && payload.options.length ? (payload as Poll) : null;
        if (next?.id !== pollId.current) setPollVotes({});
        pollId.current = next?.id ?? 0;
        setPoll(next);
      })
      .on("broadcast", { event: "nextvote" }, ({ payload }) => {
        if (payload.id === pollId.current) setPollVotes((v) => ({ ...v, [String(payload.from)]: Number(payload.choice) }));
      })
      .on("broadcast", { event: "queue" }, () => setQueueVersion((v) => v + 1))
      .on("broadcast", { event: "quiz" }, ({ payload }) => {
        setStartedAt(payload.startedAt);
        setScore(0);
      })
      .subscribe((s) => {
        setJoined(s === "SUBSCRIBED");
        if (s === "CHANNEL_ERROR") toast.error("Could not join this world");
      });
    })();
    return () => {
      cancelled = true;
      if (ch) void supabase.removeChannel(ch);
    };
  }, [me, roomId]);

  useEffect(() => {
    if (!joined) return;
    void supabase.from("ambient_messages").select("id,user_id,content").eq("room", roomId)
      .order("created_at", { ascending: false }).limit(30).then(({ data }) =>
        setChat((data ?? []).reverse().map((m) => ({ key: m.id, from: m.user_id, text: m.content }))));
  }, [joined, roomId]);

  useEffect(() => {
    if (joined && me) void channel.current?.track({ name: me.name, status, score, goal });
  }, [joined, me, status, score, goal]);

  function startQuiz() {
    const at = Date.now();
    setStartedAt(at);
    setScore(0);
    void channel.current?.send({ type: "broadcast", event: "quiz", payload: { startedAt: at } });
  }

  async function say(text: string) {
    const clean = text.trim().slice(0, 200);
    if (!clean || !joined) return;
    const { error } = await supabase.from("ambient_messages").insert({ room: roomId, content: clean });
    if (error) toast.error(error.message === "Slow down" ? "Slow down a little" : "Message not sent");
    else setDraft((d) => (d === text ? "" : d));
  }

  async function refreshBlocked() {
    const { data } = await supabase.rpc("blocked_ids");
    blockedRef.current = data ?? [];
    setBlocked(blockedRef.current);
  }

  const emit = (event: string, payload: Record<string, unknown>) => void channel.current?.send({ type: "broadcast", event, payload });

  // forget a DJ who has gone quiet
  useEffect(() => {
    if (!sync) return;
    const t = setTimeout(() => setSync(null), 10_000);
    return () => clearTimeout(t);
  }, [sync]);

  const visible = members.filter((m) => !blocked.includes(m.id));

  const mine = visible.find((m) => m.id === me?.id);
  const selected = visible.find((m) => m.id === picked && m.id !== me?.id);
  const info = WORLDS[world];

  if (world === "music")
    return (
      <MusicRoom poll={poll} pollVotes={pollVotes}
        onPoll={(options) => {
          if (!me) return;
          const next = options ? { id: Date.now(), from: me.id, options } : null;
          pollId.current = next?.id ?? 0; setPoll(next); setPollVotes({});
          emit("next", next ?? { from: me.id, options: null });
        }}
        onPollVote={(choice) => { if (!me || !poll) return; setPollVotes((v) => ({ ...v, [me.id]: choice })); emit("nextvote", { id: poll.id, from: me.id, choice }); }}
        deviceHint={!custom || custom.visibility === "public"
          ? "Not available in public rooms. Create a Music room visible to Friends or Invite link only."
          : custom.voice_enabled === false ? "This room has voice turned off. Create one with Voice ticked."
          : "Tap “Listen to voice” below, then choose files under “Play from this device”."}
        round={round} votes={votes}
        onRound={(r) => { if (!me) return; const next = { ...r, id: Date.now(), from: me.id }; roundId.current = next.id; setRound(next); setVotes({}); emit("game", next); }}
        onVote={(choice) => { if (!me || !round) return; setVotes((v) => ({ ...v, [me.id]: choice })); emit("gamevote", { id: round.id, from: me.id, choice }); }}
        sync={sync} hostOnly={!!custom} onSync={(v) => emit("sync", { ...v, from: me?.id })} roomId={roomId} title={custom?.name ?? info.label} meId={me?.id} isHost={!!custom && custom.owner_id === me?.id}
        version={queueVersion} onQueueChange={() => emit("queue", {})} members={visible}
        chat={chat.filter((c) => !blocked.includes(c.from))} nameOf={(id) => (id === me?.id ? "You" : (names.current.get(id) ?? "Someone"))}
        textEnabled={custom?.text_enabled !== false} onSend={(t) => void say(t)} onSelect={setPicked} onLeave={onClosed}
        voice={custom?.voice_enabled !== false && <AmbientVoice world={roomId} blocked={blocked} dj={!!custom && custom.visibility !== "public"} />}
        extras={<>
          {custom && custom.owner_id === me?.id && <HostBar room={custom} onClosed={onClosed} />}
          {selected && <div className="text-sm"><b>{selected.name}</b> <SafetyActions userId={selected.id} onBlocked={() => void refreshBlocked()} /></div>}
        </>} />
    );

  if (world === "study")
    return (
      <StudyRoom title={custom?.name ?? info.label} members={visible} meId={me?.id} joined={joined}
        chat={chat.filter((c) => !blocked.includes(c.from))} nameOf={(id) => (id === me?.id ? "You" : (names.current.get(id) ?? "Someone"))}
        textEnabled={custom?.text_enabled !== false} onSend={(t) => void say(t)} onGoal={setGoal} onStatus={setStatus}
        onSelect={setPicked} onLeave={onClosed} strokes={strokes.filter((s) => !blocked.includes(s.from))} exam={exam}
        onStroke={(points) => { if (!me) return; setStrokes((s) => [...s.slice(-399), { from: me.id, points }]); emit("board", { from: me.id, points }); }}
        onClear={() => { setStrokes([]); emit("board", { clear: true }); }}
        onAsk={(e) => { if (!me) return; const next = { ...e, from: me.id, id: Date.now() }; setExam(next); emit("exam", next); }}
        voice={custom?.voice_enabled !== false && <AmbientVoice world={roomId} blocked={blocked} />}
        extras={<>
          {custom && custom.owner_id === me?.id && <HostBar room={custom} onClosed={onClosed} />}
          {selected && (
            <div className="space-y-1 border-t border-white/10 pt-3 text-sm">
              <p><b>{selected.name}</b></p>
              <SafetyActions userId={selected.id} onBlocked={() => void refreshBlocked()} />
            </div>
          )}
        </>} />
    );

  return (
    <section className={stream ? "fixed inset-0 z-[100] space-y-4 overflow-y-auto bg-black p-4 [&>[data-private]]:hidden" : "space-y-4"}>
      <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-b ${info.sky} p-5 text-white shadow-xl sm:p-8`}>
        <Scene type={world} />
        <header className="relative flex items-start justify-between gap-3 drop-shadow-lg">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl">{custom?.name ?? info.label}</h1>
            <p className="text-sm text-white/75">{custom ? custom.description : info.line}</p>
          </div>
          <p className="shrink-0 rounded-full bg-white/15 px-3 py-1 text-xs backdrop-blur" aria-live="polite">
            {joined ? `${visible.length} here` : "Joining…"}
          </p>
        </header>
        <ul className="relative flex min-h-[22rem] flex-wrap content-center items-center justify-center gap-6 py-8">
          {visible.map((m) => (
            <li key={m.id} className="w-20 text-center">
              <button type="button" disabled={m.id === me?.id} onClick={() => setPicked(m.id)}
                aria-label={`${m.name}, ${m.status}`}
                className="relative mx-auto grid size-16 place-items-center rounded-full bg-black/45 font-serif text-2xl ring-1 ring-white/40 backdrop-blur transition enabled:hover:scale-105">
                {m.name.slice(0, 1).toUpperCase()}
                <span className="absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-full bg-white text-sm" aria-hidden="true">
                  {ICONS[STATUSES.indexOf(m.status)]}
                </span>
              </button>
              <p className="mt-2 truncate rounded-full bg-black/50 px-2 text-xs">{m.id === me?.id ? "You" : m.name}</p>
              {m.goal && <p className="mt-1 line-clamp-2 rounded-lg bg-white/90 px-1 text-[11px] text-black" title={m.goal}>🎯 {String(m.goal).slice(0, 80)}</p>}
              {world === "gaming" && m.score !== null && <p className="text-xs text-white/70">{m.score} pts</p>}
            </li>
          ))}
        </ul>
        {joined && !custom && visible.length === 1 && (
          <div className="relative rounded-2xl bg-black/50 p-3 text-center text-sm text-white">
            <p>You’re the first one here.</p>
            <button type="button" className="mt-3 rounded-full bg-white px-4 py-2 font-medium text-black" onClick={() => {
              navigator.clipboard.writeText(window.location.href).then(
                () => toast.success("Link copied"),
                () => toast.error("Couldn’t copy. Share the address bar link."),
              );
            }}>Copy invite link</button>
          </div>
        )}
      </div>

      {!stream && selected && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
          <p className="flex-1 text-sm"><b>{selected.name}</b><span className="block text-muted-foreground">{selected.status}</span></p>
          {selected.status === STATUSES[2] && (
            <button type="button" className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground" onClick={() => {
              void channel.current?.send({ type: "broadcast", event: "wave", payload: { from: me?.id, to: selected.id } });
              toast.success("Wave sent");
            }}>👋 Wave</button>
          )}
          <SafetyActions userId={selected.id} onBlocked={() => void refreshBlocked()} />
        </div>
      )}

      <div data-private role="group" aria-label="Your presence" className="flex gap-2 overflow-x-auto pb-1">
        {STATUSES.map((st, n) => (
          <button key={st} type="button" onClick={() => setStatus(st)} aria-pressed={(mine?.status ?? status) === st}
            className="shrink-0 rounded-full border bg-card px-4 py-2 text-sm transition aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
            {ICONS[n]} {st}
          </button>
        ))}
      </div>

      {!stream && custom && custom.owner_id === me?.id && <HostBar room={custom} onClosed={onClosed} />}
      {custom?.voice_enabled !== false && <AmbientVoice world={roomId} blocked={blocked} />}

      {(world === "chill" || world === "night") && (
        <p className="rounded-2xl border bg-card p-4 text-sm">
          <span className="text-muted-foreground">Today’s question · </span>
          {PROMPTS[Math.floor(Date.now() / 86_400_000) % PROMPTS.length]}
        </p>
      )}
      {world === "chill" && <Ambience />}
      {world === "gaming" && (
        <>
          <Arena key={startedAt} startedAt={startedAt} players={visible} meId={me?.id} onStart={startQuiz}
            onPoints={(n) => setScore((v) => (v ?? 0) + n)} />
          <button type="button" onClick={() => setStream(!stream)} aria-pressed={stream}
            className="w-full rounded-full border bg-card px-4 py-2 text-sm">
            {stream ? "Exit stream view" : "Stream view (hides chat and controls)"}
          </button>
        </>
      )}

      <div data-private hidden={custom?.text_enabled === false} className="space-y-3 rounded-3xl border bg-card p-4">
        <ul className="max-h-64 space-y-1 overflow-y-auto text-sm" aria-live="polite">
          {chat.length === 0 && <li className="text-muted-foreground">No messages. Silence is fine here.</li>}
          {chat.filter((c) => !blocked.includes(c.from)).map((c) => (
            <li key={c.key} className={/^(🏆|🌱|💪)/u.test(c.text) ? "break-words rounded-xl border border-primary bg-primary/10 p-3" : "break-words"}>
              <b>{c.from === me?.id ? "You" : (names.current.get(c.from) ?? "Someone")}</b> {c.text}
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          {REACTIONS.map((r) => (
            <button key={r} type="button" onClick={() => void say(r)} className="rounded-full border px-3 py-1">{r}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={draft} maxLength={200} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void say(draft)} aria-label="Message the room" placeholder="Say something, if you like"
            className="min-w-0 flex-1 rounded-full border bg-background px-4 py-2 text-sm" />
          <button type="button" onClick={() => void say(draft)} className="rounded-full bg-primary px-4 text-sm text-primary-foreground">Send</button>
        </div>
      </div>
    </section>
  );
}

function Ambience() {
  const [on, setOn] = useState(false);
  const [volume, setVolume] = useState(0.6);
  const gain = useRef<GainNode | null>(null);
  useEffect(() => {
    if (!on) return;
    const ctx = new AudioContext();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0, last = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    gain.current = ctx.createGain();
    gain.current.gain.value = volume;
    src.connect(gain.current).connect(ctx.destination);
    src.start();
    return () => void ctx.close();
  }, [on]);
  useEffect(() => {
    if (gain.current) gain.current.gain.value = volume;
  }, [volume]);
  return (
    <div className="space-y-3">
    <button type="button" onClick={() => setOn(!on)} className="w-full rounded-2xl border bg-card p-5 font-medium transition hover:border-primary">
      {on ? "Stop" : "Play"} soft background noise
    </button>
      <label className="flex items-center gap-3 px-2 text-sm">
        Volume
        <input type="range" min={0} max={1} step={0.05} value={volume} className="flex-1 accent-primary"
          onChange={(e) => setVolume(Number(e.target.value))} />
      </label>
    </div>
  );
}
