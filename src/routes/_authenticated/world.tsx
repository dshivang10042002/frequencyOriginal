import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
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
const QUIZ: [string, string[], number][] = [
  ["Capital of Australia?", ["Sydney", "Canberra", "Melbourne", "Perth"], 1],
  ["Which planet is the Red Planet?", ["Venus", "Jupiter", "Mars", "Mercury"], 2],
  ["What is 17 × 6?", ["96", "102", "112", "108"], 1],
  ["Who wrote the Indian national anthem?", ["Tagore", "Bankim Chandra", "Iqbal", "Premchand"], 0],
  ["Gold’s chemical symbol?", ["Ag", "Gd", "Go", "Au"], 3],
];
const PER_QUESTION = 15_000;

const PLAYLISTS = [
  { title: "Arijit Singh", src: "https://open.spotify.com/embed/artist/4YRxDV8wJFPHPTeXepOstw" },
  { title: "KK", src: "https://open.spotify.com/embed/playlist/3cRoWQOIpmhvgKdwvwPFBX" },
];

type Member = { id: string; name: string; status: string; score: number | null };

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

  return (
    <>
      <header>
        <h1 className="font-serif text-4xl">Ambient</h1>
        <p className="text-muted-foreground">Find your space. Stay your way.</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {(Object.keys(WORLDS) as World[]).map((w) => (
          <button key={w} type="button" onClick={() => onEnter(w)}
            className={`rounded-3xl bg-gradient-to-br ${WORLDS[w].sky} p-6 text-left text-white shadow-lg transition hover:-translate-y-0.5`}>
            <span className="flex justify-between">
              <span className="text-3xl" aria-hidden="true">{WORLDS[w].emoji}</span>
              <span className="h-fit rounded-full bg-white/15 px-3 py-1 text-xs">{counts[w] ?? 0} here</span>
            </span>
            <span className="mt-6 block font-serif text-2xl">{WORLDS[w].label}</span>
            <span className="block text-sm text-white/80">{WORLDS[w].line}</span>
            <span className="mt-3 block text-xs text-white/60">{WORLDS[w].mood}</span>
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
    if (joined && me) void channel.current?.track({ name: me.name, status, score });
  }, [joined, me, status, score]);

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

  const visible = members.filter((m) => !blocked.includes(m.id));

  const mine = visible.find((m) => m.id === me?.id);
  const selected = visible.find((m) => m.id === picked && m.id !== me?.id);
  const info = WORLDS[world];

  return (
    <section className="space-y-4">
      <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-b ${info.sky} p-5 text-white shadow-xl sm:p-8`}>
        <header className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl">{custom?.name ?? info.label}</h1>
            <p className="text-sm text-white/75">{custom ? custom.description : info.line}</p>
          </div>
          <p className="shrink-0 rounded-full bg-white/15 px-3 py-1 text-xs backdrop-blur" aria-live="polite">
            {joined ? `${visible.length} here` : "Joining…"}
          </p>
        </header>
        <ul className="flex min-h-56 flex-wrap content-center items-center justify-center gap-6 py-8">
          {visible.map((m) => (
            <li key={m.id} className="w-20 text-center">
              <button type="button" disabled={m.id === me?.id} onClick={() => setPicked(m.id)}
                aria-label={`${m.name}, ${m.status}`}
                className="relative mx-auto grid size-16 place-items-center rounded-full bg-white/20 font-serif text-2xl ring-1 ring-white/40 backdrop-blur transition enabled:hover:scale-105">
                {m.name.slice(0, 1).toUpperCase()}
                <span className="absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-full bg-white text-sm" aria-hidden="true">
                  {ICONS[STATUSES.indexOf(m.status)]}
                </span>
              </button>
              <p className="mt-2 truncate text-xs">{m.id === me?.id ? "You" : m.name}</p>
              {world === "gaming" && m.score !== null && <p className="text-xs text-white/70">{m.score} pts</p>}
            </li>
          ))}
        </ul>
        {joined && !custom && visible.length === 1 && (
          <div className="text-center text-sm text-white/80">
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

      {selected && (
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

      <div role="group" aria-label="Your presence" className="flex gap-2 overflow-x-auto pb-1">
        {STATUSES.map((st, n) => (
          <button key={st} type="button" onClick={() => setStatus(st)} aria-pressed={(mine?.status ?? status) === st}
            className="shrink-0 rounded-full border bg-card px-4 py-2 text-sm transition aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
            {ICONS[n]} {st}
          </button>
        ))}
      </div>

      {custom && custom.owner_id === me?.id && <HostBar room={custom} onClosed={onClosed} />}
      {custom?.voice_enabled !== false && <AmbientVoice world={roomId} blocked={blocked} />}

      {(world === "chill" || world === "night") && (
        <p className="rounded-2xl border bg-card p-4 text-sm">
          <span className="text-muted-foreground">Today’s question · </span>
          {PROMPTS[Math.floor(Date.now() / 86_400_000) % PROMPTS.length]}
        </p>
      )}
      {world === "study" && <FocusTimer />}
      {world === "chill" && <Ambience />}
      {world === "gaming" && (
        <Quiz key={startedAt} startedAt={startedAt} onStart={startQuiz} onPoint={() => setScore((v) => (v ?? 0) + 1)} />
      )}
      {world === "music" && (
        <div className="grid gap-4 md:grid-cols-2">
          {PLAYLISTS.map((p) => (
            <iframe key={p.title} title={p.title} src={p.src} height={352} loading="lazy"
              allow="encrypted-media; clipboard-write" className="w-full rounded-2xl border-0" />
          ))}
        </div>
      )}

      <div hidden={custom?.text_enabled === false} className="space-y-3 rounded-3xl border bg-card p-4">
        <ul className="max-h-64 space-y-1 overflow-y-auto text-sm" aria-live="polite">
          {chat.length === 0 && <li className="text-muted-foreground">No messages. Silence is fine here.</li>}
          {chat.filter((c) => !blocked.includes(c.from)).map((c) => (
            <li key={c.key} className="break-words">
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

function FocusTimer() {
  const cycle = (useNow() / 1000) % 1800; // shared 25 + 5 minute clock
  const focusing = cycle < 1500;
  const left = Math.floor((focusing ? 1500 : 1800) - cycle);
  const done = focusing ? cycle / 1500 : (cycle - 1500) / 300;
  return (
    <div className="rounded-3xl border bg-card p-6 text-center">
      <p className="font-serif text-6xl tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
      <p className="text-sm text-muted-foreground">{focusing ? "Focus together" : "Take a break"}</p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${done * 100}%` }} />
      </div>
    </div>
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

function Quiz({ startedAt, onStart, onPoint }: { startedAt: number; onStart: () => void; onPoint: () => void }) {
  const now = useNow();
  const [answered, setAnswered] = useState<Record<number, number>>({});
  const i = startedAt ? Math.max(0, Math.floor((now - startedAt) / PER_QUESTION)) : -1;
  const q = QUIZ[i];
  const correct = QUIZ.filter((item, n) => answered[n] === item[2]).length;
  if (!q)
    return (
      <div className="space-y-3 text-center">
        {startedAt > 0 && <p className="font-serif text-2xl">You got {correct} of {QUIZ.length}</p>}
      <button type="button" onClick={onStart} className="w-full rounded-full bg-primary p-4 font-medium text-primary-foreground">
        {startedAt ? "Play again" : "Start quiz"}
      </button>
      </div>
    );
  return (
    <div className="space-y-2 rounded-3xl border bg-card p-5">
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary transition-all duration-500" style={{ width: `${100 - (((now - startedAt) % PER_QUESTION) / PER_QUESTION) * 100}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">Question {i + 1} of {QUIZ.length}</p>
      <p className="text-lg font-medium">{q[0]}</p>
      {q[1].map((option, n) => (
        <button key={option} type="button" disabled={i in answered}
          onClick={() => { setAnswered({ ...answered, [i]: n }); if (n === q[2]) onPoint(); }}
          className="block w-full rounded-xl border p-3 text-left text-sm transition enabled:hover:border-primary">
          {option}{i in answered && n === q[2] && " ✓"}{answered[i] === n && n !== q[2] && " ✗"}
        </button>
      ))}
    </div>
  );
}
