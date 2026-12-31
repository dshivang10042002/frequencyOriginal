import { ArrowLeft, Check, GraduationCap, PenLine, CloudRain, Maximize, MessageCircle, Mic, SendHorizontal, SlidersHorizontal, Users, X } from "lucide-react";
import { ExamQuiz, Whiteboard, type Exam, type Stroke } from "@/components/ambient/StudyTools";
import { useEffect, useRef, useState, type ReactNode } from "react";

const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=80&w=2400`;
const THEMES = [
  { name: "Grand library", src: "/scenes/library-hall.jpg" },
  { name: "Cozy room", src: img("1758437053633-0cf081264919") },
  { name: "Lamp and books", src: img("1560976813-060185623241") },
];
const MODES = ["Silent Study", "Focus Together", "Discussion", "Exam Prep"] as const;
const PRESETS = [[25, 5], [50, 10]] as const;
const glass = "border border-white/10 bg-neutral-950/65 text-white shadow-2xl backdrop-blur-xl";
const icon = "grid size-11 place-items-center rounded-full transition hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 aria-pressed:bg-white aria-pressed:text-black";
const chip = "rounded-full px-4 py-1.5 text-sm text-white/75 transition hover:text-white aria-pressed:bg-white aria-pressed:text-black disabled:opacity-40";

function readDays(): string[] {
  try { return JSON.parse(localStorage.getItem("study-days") ?? "[]") as string[]; } catch { return []; }
}
function streakOf(days: string[]) {
  const d = new Date();
  if (!days.includes(d.toDateString())) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.includes(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function useRain(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const ctx = new AudioContext();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.12;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = 2200;
    source.buffer = buffer;
    source.loop = true;
    source.connect(filter).connect(ctx.destination);
    source.start();
    return () => void ctx.close();
  }, [on]);
}

type Member = { id: string; name: string; status: string; goal?: string };
type Props = {
  title: string; members: Member[]; meId: string | undefined; joined: boolean;
  chat: { key: string; from: string; text: string }[]; nameOf: (id: string) => string;
  textEnabled: boolean; voice: ReactNode; extras: ReactNode;
  onSend: (text: string) => void; onGoal: (goal: string) => void; onStatus: (s: string) => void;
  onSelect: (id: string) => void; onLeave: () => void;
  strokes: Stroke[]; exam: Exam | null; onStroke: (points: string) => void; onClear: () => void; onAsk: (e: Omit<Exam, "from" | "id">) => void;
};

export function StudyRoom(p: Props) {
  const [now, setNow] = useState(Date.now());
  const [theme, setTheme] = useState(0);
  const [mode, setMode] = useState<(typeof MODES)[number]>("Focus Together");
  const [preset, setPreset] = useState(0);
  const [rain, setRain] = useState(false);
  const [panel, setPanel] = useState<"people" | "chat" | "voice" | "settings" | "board" | "quiz" | null>(null);
  const [draft, setDraft] = useState("");
  const [goal, setGoal] = useState("");
  const [locked, setLocked] = useState(false);
  const [isPublic, setPublic] = useState(true);
  const [review, setReview] = useState(false);
  const [days, setDays] = useState(readDays);
  const goalEnd = useRef(0);
  useRain(rain);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  // clock-aligned: everyone on a preset shares blocks, with a long break after every 4th
  const [focusMin, breakMin] = PRESETS[preset]!;
  const focus = focusMin * 60;
  const short = breakMin * 60;
  const long = preset === 0 ? 900 : 1200;
  const unit = focus + short;
  const set = unit * 3 + focus + long;
  const seconds = now / 1000;
  const inSet = seconds % set;
  const index = Math.min(3, Math.floor(inSet / unit));
  const at = inSet - index * unit;
  const rest = index === 3 ? long : short;
  const focusing = at < focus;
  const left = Math.floor((focusing ? focus : focus + rest) - at);
  const progress = focusing ? at / focus : (at - focus) / rest;
  const talkMode = mode === "Discussion" || mode === "Exam Prep";
  const quiet = mode === "Silent Study" || (focusing && !talkMode);

  const { onStatus } = p;
  useEffect(() => {
    onStatus(talkMode ? "Open to talk" : focusing ? "Focusing" : "Taking a break");
  }, [talkMode, focusing, onStatus]);

  useEffect(() => {
    if (locked && seconds >= goalEnd.current) setReview(true);
  }, [locked, seconds]);

  function setTarget() {
    goalEnd.current = seconds + left + (focusing ? 0 : focus);
    setLocked(true);
    p.onGoal(isPublic ? goal.trim() : "");
  }

  function finish(result: "done" | "partly" | "no", share: boolean) {
    if (share) p.onSend(`${result === "done" ? "🏆 I finished" : result === "partly" ? "🌱 I made progress on" : "💪 I’ll try again"}: ${goal.trim()}`);
    if (result === "done") {
      const next = [...new Set([...days, new Date().toDateString()])].slice(-365);
      setDays(next);
      try { localStorage.setItem("study-days", JSON.stringify(next)); } catch { /* streak is optional */ }
    }
    setGoal(""); setLocked(false); setReview(false); p.onGoal("");
  }

  function send() {
    if (!draft.trim()) return;
    p.onSend(draft);
    setDraft("");
  }

  const R = 154;
  const length = 2 * Math.PI * R;
  const canShare = isPublic && p.textEnabled;
  const panels = [
    ["people", Users, "People"], ["chat", MessageCircle, "Chat"], ["voice", Mic, "Voice"], ["board", PenLine, "Whiteboard"], ["quiz", GraduationCap, "Exam quiz"], ["settings", SlidersHorizontal, "Room settings"],
  ] as const;

  return (
    <div className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-neutral-950 text-white">
      <img src={THEMES[theme]!.src} alt="" className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(0_0_0/.55),rgb(0_0_0/.25)_55%,rgb(0_0_0/.8))]" />
      {rain && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-25 motion-safe:animate-[rain_.5s_linear_infinite]"
          style={{ backgroundImage: "repeating-linear-gradient(100deg,transparent 0 38px,#bfe3ff 38px 39px,transparent 39px 71px)", backgroundSize: "100% 120px" }} />
      )}
      <style>{`@keyframes rain{to{background-position:-20px 120px}}`}</style>

      <header className="relative flex items-center gap-3 p-4">
        <button type="button" className={`${icon} ${glass}`} onClick={p.onLeave} aria-label="Leave room"><ArrowLeft className="size-5" /></button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold">{p.title}</h1>
          <p className="flex items-center gap-1.5 text-xs text-white/70">
            <span className="size-1.5 rounded-full bg-emerald-400" />{p.joined ? `${p.members.length} studying` : "Connecting…"}
          </p>
        </div>
        <p className={`${glass} rounded-full px-4 py-2 text-xs`}>🔥 {streakOf(days)} day streak</p>
        <button type="button" className={`${icon} ${glass} hidden sm:grid`} aria-label="Full screen" onClick={() => {
          void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
        }}><Maximize className="size-4" /></button>
      </header>

      <main className="relative flex min-h-0 flex-1 flex-col items-center gap-5 overflow-y-auto px-4 py-2 [justify-content:safe_center]">
        <div className={`${glass} flex max-w-full shrink-0 gap-1 overflow-x-auto rounded-full p-1`}>
          {MODES.map((m) => <button key={m} type="button" className={`${chip} shrink-0`} aria-pressed={mode === m} onClick={() => setMode(m)}>{m}</button>)}
        </div>

        <div className="relative grid size-72 shrink-0 place-items-center sm:size-80" role="timer">
          <svg viewBox="0 0 340 340" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="170" cy="170" r={R} fill="rgb(10 10 10 / .45)" stroke="rgb(255 255 255 / .12)" strokeWidth="6" />
            <circle cx="170" cy="170" r={R} fill="none" stroke={focusing ? "#fcd34d" : "#6ee7b7"} strokeWidth="6" strokeLinecap="round"
              strokeDasharray={length} strokeDashoffset={length * (1 - progress)} />
          </svg>
          <div className="relative text-center">
            <p className="text-xs font-medium uppercase tracking-[0.3em] text-white/60">{focusing ? "Focus" : index === 3 ? "Long break" : "Break"}</p>
            <p className="text-7xl font-extralight tabular-nums sm:text-8xl">{String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}</p>
            <p className="text-xs text-white/60">Round {index + 1} of 4 · shared timer</p>
          </div>
        </div>

        <div className="w-full max-w-md shrink-0">
          {review ? (
            <div className={`${glass} rounded-3xl p-5 text-center`}>
              <p className="font-medium">Did you finish “{goal}”?</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {([["done", "Done"], ["partly", "Partly"], ["no", "Not yet"]] as const).map(([v, l]) => (
                  <button key={v} type="button" className="rounded-full bg-white px-4 py-2 text-sm font-medium text-black" onClick={() => finish(v, canShare)}>{l}</button>
                ))}
                <button type="button" className={chip} onClick={() => setReview(false)}>Keep going</button>
              </div>
              <p className="mt-2 text-xs text-white/60">{canShare ? "Your result is shared with the room." : "Your result stays private."}</p>
            </div>
          ) : locked ? (
            <div className={`${glass} flex items-center gap-3 rounded-full py-2 pl-5 pr-2`}>
              <p className="min-w-0 flex-1 truncate text-sm">{goal}</p>
              <button type="button" onClick={() => setReview(true)} className="flex items-center gap-1 rounded-full bg-emerald-300 px-4 py-2 text-sm font-medium text-black"><Check className="size-4" />Done</button>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (goal.trim()) setTarget(); }}>
              <div className={`${glass} flex items-center gap-2 rounded-full py-1.5 pl-5 pr-1.5`}>
                <input value={goal} maxLength={80} onChange={(e) => setGoal(e.target.value)} aria-label="Study goal" placeholder="What will you finish this session?"
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-white/50" />
                <button type="submit" disabled={!goal.trim()} className="rounded-full bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-40">Start</button>
              </div>
              <label className="mt-2 flex justify-center gap-2 text-xs text-white/70"><input type="checkbox" checked={isPublic} onChange={(e) => setPublic(e.target.checked)} />Show my goal to the room</label>
            </form>
          )}
        </div>
      </main>

      <nav className="relative flex justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className={`${glass} flex gap-1 rounded-full p-1.5`}>
          {panels.filter(([id]) => (id !== "quiz" || mode === "Exam Prep") && (id !== "chat" || p.textEnabled) && (id !== "voice" || (p.voice && mode !== "Silent Study"))).map(([id, Icon, label]) => (
            <button key={id} type="button" className={icon} aria-label={label} title={label} aria-pressed={panel === id} onClick={() => setPanel(panel === id ? null : id)}><Icon className="size-5" /></button>
          ))}
          <button type="button" className={icon} aria-label="Rain" title="Rain" aria-pressed={rain} onClick={() => setRain(!rain)}><CloudRain className="size-5" /></button>
        </div>
      </nav>

      {/* stays mounted when closed so an active voice call is not dropped */}
      <aside className={`${glass} absolute inset-x-3 bottom-24 top-20 z-10 flex-col rounded-3xl p-5 sm:left-auto sm:w-80 ${panel ? "flex" : "hidden"}`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">{panels.find(([id]) => id === panel)?.[2]}</h2>
          <button type="button" className={icon} aria-label="Close panel" onClick={() => setPanel(null)}><X className="size-4" /></button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
          {panel === "people" && p.members.map((m) => (
            <button key={m.id} type="button" disabled={m.id === p.meId} onClick={() => p.onSelect(m.id)} className="flex w-full items-center gap-3 text-left">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-300 to-rose-400 text-sm font-semibold text-black">{m.name.slice(0, 1).toUpperCase()}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{m.id === p.meId ? "You" : m.name}</span>
                <span className="block truncate text-xs text-white/60">{m.goal ? String(m.goal).slice(0, 80) : m.status}</span>
              </span>
            </button>
          ))}
          {panel === "chat" && (
            <ul className="space-y-3 text-sm">
              {p.chat.length === 0 && <li className="text-white/60">No messages yet.</li>}
              {p.chat.map((c) => <li key={c.key} className="break-words rounded-2xl bg-white/10 px-3 py-2"><b className="block text-xs text-amber-200">{p.nameOf(c.from)}</b>{c.text}</li>)}
            </ul>
          )}
          <div className={panel === "voice" && mode !== "Silent Study" ? "text-neutral-900 dark:text-white" : "hidden"}>{mode !== "Silent Study" && p.voice}</div>
          <div className={panel === "people" ? "" : "hidden"}>{p.extras}</div>
          {panel === "board" && <Whiteboard strokes={p.strokes} onStroke={p.onStroke} onClear={p.onClear} />}
          <div className={panel === "quiz" && mode === "Exam Prep" ? "" : "hidden"}><ExamQuiz exam={p.exam} onAsk={p.onAsk} asker={p.exam ? p.nameOf(p.exam.from) : ""} /></div>
          {panel === "settings" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {THEMES.map((t, n) => (
                  <button key={t.name} type="button" onClick={() => setTheme(n)} aria-pressed={theme === n} aria-label={t.name}
                    className="aspect-square overflow-hidden rounded-xl ring-white aria-pressed:ring-2"><img src={t.src} alt="" className="size-full object-cover" /></button>
                ))}
              </div>
              <p className="text-xs text-white/60">Timer length</p>
              <div className="flex gap-2">
                {PRESETS.map(([f, b], n) => <button key={f} type="button" className={`${chip} border border-white/20`} disabled={locked} aria-pressed={preset === n} onClick={() => setPreset(n)}>{f} / {b} min</button>)}
              </div>
            </>
          )}
        </div>
        {panel === "chat" && (quiet ? <p className="pt-3 text-xs text-white/60">Sending opens at the break.</p> : (
          <form className="flex gap-2 pt-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input value={draft} maxLength={200} onChange={(e) => setDraft(e.target.value)} aria-label="Message" placeholder="Message" className="min-w-0 flex-1 rounded-full bg-white/10 px-4 text-sm outline-none" />
            <button type="submit" className={icon} aria-label="Send"><SendHorizontal className="size-5" /></button>
          </form>
        ))}
      </aside>
    </div>
  );
}
