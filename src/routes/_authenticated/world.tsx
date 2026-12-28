import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { SafetyActions } from "@/components/people/SafetyActions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/world")({ component: WorldPage });

const WORLDS = {
  study: { label: "Study", bg: "from-emerald-500/20" },
  chill: { label: "Chill", bg: "from-orange-400/20" },
  gaming: { label: "Gaming", bg: "from-violet-500/20" },
  music: { label: "Music", bg: "from-sky-500/20" },
} as const;
type World = keyof typeof WORLDS;

const STATUSES = ["Open to talking", "Here but quiet", "Focusing", "Just relaxing", "Want to meet someone new"];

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
    <main className={`min-h-screen bg-gradient-to-b ${WORLDS[world].bg} to-background px-4 py-8`}>
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="font-serif text-3xl">Ambient World</h1>
        <nav className="flex gap-2">
          {(Object.keys(WORLDS) as World[]).map((w) => (
            <button key={w} type="button" onClick={() => setWorld(w)} aria-pressed={w === world}
              className="rounded-full border px-4 py-1.5 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground">
              {WORLDS[w].label}
            </button>
          ))}
        </nav>
        <Room key={world} world={world} />
      </div>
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

  return (
    <section className="space-y-6">
      <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Your presence"
        className="w-full rounded-md border bg-card p-2 text-sm">
        {STATUSES.map((s) => <option key={s}>{s}</option>)}
      </select>

      {world === "study" && <FocusTimer />}
      {world === "chill" && <Ambience />}
      {world === "gaming" && (
        <Quiz key={startedAt} startedAt={startedAt} onStart={startQuiz} onPoint={() => setScore((s) => (s ?? 0) + 1)} />
      )}
      {world === "music" && PLAYLISTS.map((p) => (
        <iframe key={p.title} title={p.title} src={p.src} height={232} loading="lazy"
          allow="encrypted-media; clipboard-write" className="w-full rounded-xl border-0" />
      ))}

      <ul className="divide-y rounded-xl border bg-card px-4">
        {visible.length === 0 && <li className="py-3 text-sm text-muted-foreground">Joining…</li>}
        {visible.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span className="flex-1">
              <b>{m.name}</b>{m.id === me?.id && " (you)"}
              <span className="block text-xs text-muted-foreground">
                {m.status}{world === "gaming" && m.score !== null && ` · ${m.score} pts`}
              </span>
            </span>
            {m.id !== me?.id && (
              <>
                {(m.status === STATUSES[0] || m.status === STATUSES[4]) && (
                  <button type="button" className="text-xs" onClick={() =>
                    void channel.current?.send({ type: "broadcast", event: "wave", payload: { from: me?.id, to: m.id } })}>
                    👋 Wave
                  </button>
                )}
                <SafetyActions userId={m.id} />
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function FocusTimer() {
  const cycle = (useNow() / 1000) % 1800; // shared 25 + 5 minute clock
  const focusing = cycle < 1500;
  const left = Math.floor((focusing ? 1500 : 1800) - cycle);
  return (
    <p className="text-center font-serif text-5xl tabular-nums">
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      <span className="block text-sm text-muted-foreground">{focusing ? "Focus together" : "Break"}</span>
    </p>
  );
}

function Ambience() {
  const [on, setOn] = useState(false);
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
    src.connect(ctx.destination);
    src.start();
    return () => void ctx.close();
  }, [on]);
  return (
    <button type="button" onClick={() => setOn(!on)} className="w-full rounded-md border bg-card p-3 text-sm">
      {on ? "Stop" : "Play"} soft background noise
    </button>
  );
}

function Quiz({ startedAt, onStart, onPoint }: { startedAt: number; onStart: () => void; onPoint: () => void }) {
  const now = useNow();
  const [answered, setAnswered] = useState<Record<number, number>>({});
  const i = startedAt ? Math.max(0, Math.floor((now - startedAt) / PER_QUESTION)) : -1;
  const q = QUIZ[i];
  if (!q)
    return (
      <button type="button" onClick={onStart} className="w-full rounded-md bg-primary p-3 text-primary-foreground">
        {startedAt ? "Play again" : "Start quiz"}
      </button>
    );
  return (
    <div className="space-y-2 rounded-xl border bg-card p-4">
      <p className="font-medium">{i + 1}. {q[0]}</p>
      {q[1].map((option, n) => (
        <button key={option} type="button" disabled={i in answered}
          onClick={() => { setAnswered({ ...answered, [i]: n }); if (n === q[2]) onPoint(); }}
          className="block w-full rounded-md border p-2 text-left text-sm">
          {option}{i in answered && n === q[2] && " ✓"}{answered[i] === n && n !== q[2] && " ✗"}
        </button>
      ))}
    </div>
  );
}
