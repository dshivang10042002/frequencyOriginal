import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { SafetyActions } from "@/components/people/SafetyActions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/world")({ component: WorldPage });

const WORLDS = {
  study: { label: "Study", emoji: "📚", line: "Focus side by side", sky: "from-[#0f2e2a] via-[#174a40] to-[#2f6b55]" },
  chill: { label: "Chill", emoji: "🌅", line: "Slow down together", sky: "from-[#3b1d3f] via-[#8a3f55] to-[#e08a5b]" },
  gaming: { label: "Gaming", emoji: "🎮", line: "Quick quiz, live scores", sky: "from-[#160f38] via-[#35207a] to-[#6b3fc4]" },
  music: { label: "Music", emoji: "🎧", line: "Arijit and KK on tap", sky: "from-[#071a33] via-[#0d3b66] to-[#1b7a8c]" },
} as const;
type World = keyof typeof WORLDS;

const STATUSES = ["Open to talking", "Here but quiet", "Focusing", "Just relaxing", "Want to meet someone new"];
const ICONS = ["💬", "🤫", "🎯", "😌", "👋"];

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
  const [world, setWorld] = useState<World>("study");
  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-5 px-4 py-6">
      <nav aria-label="Worlds" className="grid grid-cols-4 gap-2">
        {(Object.keys(WORLDS) as World[]).map((w) => (
          <button key={w} type="button" onClick={() => setWorld(w)} aria-pressed={w === world}
            className={`rounded-2xl bg-gradient-to-br ${WORLDS[w].sky} p-2 text-center text-white sm:p-3 sm:text-left opacity-55 transition hover:opacity-90 aria-pressed:opacity-100 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 aria-pressed:ring-offset-background`}>
            <span className="block text-xl" aria-hidden="true">{WORLDS[w].emoji}</span>
            <span className="text-sm font-semibold">{WORLDS[w].label}</span>
          </button>
        ))}
      </nav>
      <Room key={world} world={world} />
    </main>
  );
}

function Room({ world }: { world: World }) {
  const [me, setMe] = useState<{ id: string; name: string } | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [status, setStatus] = useState(STATUSES[1]!);
  const [score, setScore] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [joined, setJoined] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const names = useRef(new Map<string, string>());
  const blockedRef = useRef<string[]>([]);

  useEffect(() => {
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      const [p, b] = await Promise.all([
        supabase.from("profiles").select("display_name,username").eq("id", data.user.id).maybeSingle(),
        supabase.from("user_blocks").select("blocked_id"),
      ]);
      blockedRef.current = b.data?.map((r) => r.blocked_id) ?? [];
      setBlocked(blockedRef.current);
      setMe({ id: data.user.id, name: p.data?.display_name || p.data?.username || "Member" });
    })();
  }, []);

  useEffect(() => {
    if (!me) return;
    const ch = supabase.channel(`world:${world}`, {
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
      .on("broadcast", { event: "quiz" }, ({ payload }) => {
        setStartedAt(payload.startedAt);
        setScore(0);
      })
      .subscribe((s) => {
        setJoined(s === "SUBSCRIBED");
        if (s === "CHANNEL_ERROR") toast.error("Could not join this world");
      });
    return () => void supabase.removeChannel(ch);
  }, [me, world]);

  useEffect(() => {
    if (joined && me) void channel.current?.track({ name: me.name, status, score });
  }, [joined, me, status, score]);

  function startQuiz() {
    const at = Date.now();
    setStartedAt(at);
    setScore(0);
    void channel.current?.send({ type: "broadcast", event: "quiz", payload: { startedAt: at } });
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
            <h1 className="font-serif text-3xl sm:text-4xl">{info.label} World</h1>
            <p className="text-sm text-white/75">{info.line}</p>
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
        {joined && visible.length === 1 && (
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
          {(selected.status === STATUSES[0] || selected.status === STATUSES[4]) && (
            <button type="button" className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground" onClick={() => {
              void channel.current?.send({ type: "broadcast", event: "wave", payload: { from: me?.id, to: selected.id } });
              toast.success("Wave sent");
            }}>👋 Wave</button>
          )}
          <SafetyActions userId={selected.id} />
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
