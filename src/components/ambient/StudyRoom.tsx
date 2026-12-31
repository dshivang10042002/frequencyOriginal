import { useEffect, useRef, useState, type ReactNode } from "react";

const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=80&w=2400`;
const THEMES = [
  { name: "Grand library", src: "/scenes/library-hall.jpg" },
  { name: "Cozy room", src: img("1758437053633-0cf081264919") },
  { name: "Lamp and books", src: img("1560976813-060185623241") },
];
const MODES = ["Silent Study", "Focus Together", "Discussion", "Exam Prep"] as const;
const PRESETS = [[25, 5], [50, 10]] as const;
const glass = "rounded-2xl border border-white/10 bg-black/55 text-white backdrop-blur-md";
const pill = "rounded-full border border-white/15 px-3 py-1.5 text-sm hover:bg-white/10 aria-pressed:bg-white aria-pressed:text-black";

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
};

export function StudyRoom(p: Props) {
  const [now, setNow] = useState(Date.now());
  const [theme, setTheme] = useState(0);
  const [mode, setMode] = useState<(typeof MODES)[number]>("Focus Together");
  const [preset, setPreset] = useState(0);
  const [rain, setRain] = useState(false);
  const [showChat, setShowChat] = useState(false);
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

  // clock-aligned, so everyone on the same preset is in the same block
  const [focusMin, breakMin] = PRESETS[preset]!;
  const focus = focusMin * 60;
  const cycle = focus + breakMin * 60;
  const seconds = now / 1000;
  const at = seconds % cycle;
  const focusing = at < focus;
  const left = Math.floor((focusing ? focus : cycle) - at);
  const progress = focusing ? at / focus : (at - focus) / (cycle - focus);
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
    goalEnd.current = Math.floor(seconds / cycle) * cycle + focus + (focusing ? 0 : cycle);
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

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-stone-950 text-white">
      <img src={THEMES[theme]!.src} alt="" className="fixed inset-0 size-full object-cover" />
      <div className="fixed inset-0 bg-black/35" />
      {rain && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 opacity-30 motion-safe:animate-[rain_.5s_linear_infinite]"
          style={{ backgroundImage: "repeating-linear-gradient(100deg,transparent 0 38px,#bfe3ff 38px 39px,transparent 39px 71px)", backgroundSize: "100% 120px" }} />
      )}
      <style>{`@keyframes rain{to{background-position:-20px 120px}}`}</style>

      <div className="relative flex min-h-full flex-col gap-4 p-3 sm:p-5">
        <div className={`${glass} mx-auto flex flex-wrap items-center justify-center gap-2 p-2`}>
          <button type="button" className={pill} onClick={p.onLeave}>← Leave</button>
          <button type="button" className={pill} onClick={() => setTheme((theme + 1) % THEMES.length)}>🖼 {THEMES[theme]!.name}</button>
          <button type="button" className={pill} aria-pressed={rain} onClick={() => setRain(!rain)}>🌧 Rain</button>
          <button type="button" className={pill} aria-pressed={showChat} onClick={() => setShowChat(!showChat)}>💬 Chat {p.chat.length || ""}</button>
          <button type="button" className={pill} onClick={() => {
            void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
          }}>⤢ Full</button>
        </div>

        <div className="grid flex-1 items-start gap-4 lg:grid-cols-[17rem_1fr_15rem]">
          <aside className={`${glass} order-2 space-y-3 p-4 lg:order-1`}>
            <h1 className="font-serif text-2xl">{p.title}</h1>
            <dl className="grid grid-cols-2 gap-y-1 text-sm">
              <dt className="text-white/60">Phase</dt><dd className="text-right">{focusing ? "Focus" : "Break"}</dd>
              <dt className="text-white/60">Round today</dt><dd className="text-right">{Math.floor(((now - new Date().setHours(0, 0, 0, 0)) / 1000) / cycle) + 1}</dd>
              <dt className="text-white/60">Your streak</dt><dd className="text-right">🔥 {streakOf(days)} days</dd>
            </dl>
            <div className="flex flex-wrap gap-1">
              {MODES.map((m) => <button key={m} type="button" className={`${pill} text-xs`} aria-pressed={mode === m} onClick={() => setMode(m)}>{m}</button>)}
            </div>
            {!locked && (
              <div className="space-y-2">
                <input value={goal} maxLength={80} onChange={(e) => setGoal(e.target.value)} aria-label="Study goal" placeholder="My goal for this block"
                  className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm placeholder:text-white/50" />
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={isPublic} onChange={(e) => setPublic(e.target.checked)} /> Show my goal to the room</label>
                <button type="button" className={pill} disabled={!goal.trim()} onClick={setTarget}>Set goal</button>
              </div>
            )}
            {mode !== "Silent Study" && p.voice}
            {p.extras}
          </aside>

          <main className={`${glass} order-1 mx-auto w-full max-w-sm space-y-4 self-center p-6 text-center lg:order-2`}>
            <div className="mx-auto grid size-60 place-items-center rounded-full" role="timer"
              style={{ background: `conic-gradient(${focusing ? "#f87171" : "#34d399"} ${progress * 360}deg, rgb(255 255 255 / .15) 0)` }}>
              <div className="grid size-52 place-content-center rounded-full bg-black/80">
                <p className="text-6xl font-light tabular-nums">{String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}</p>
                <p className="text-sm text-white/60">{focusing ? "Stay with it" : "Stretch and breathe"}</p>
              </div>
            </div>
            <div className="flex justify-center gap-2">
              {PRESETS.map(([f, b], i) => <button key={f} type="button" className={pill} disabled={locked} aria-pressed={preset === i} onClick={() => setPreset(i)}>{f} / {b}</button>)}
            </div>
            {review ? (
              <div className="space-y-2">
                <p>Did you finish “{goal}”?</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {([["done", "Done"], ["partly", "Partly"], ["no", "Not yet"]] as const).map(([v, l]) => (
                    <button key={v} type="button" className={pill} onClick={() => finish(v, isPublic && p.textEnabled)}>{l}{isPublic && p.textEnabled && " · share"}</button>
                  ))}
                  <button type="button" className={pill} onClick={() => setReview(false)}>Keep going</button>
                </div>
              </div>
            ) : locked && (
              <p className="text-sm">🎯 {goal} <button type="button" className="underline" onClick={() => setReview(true)}>I’m done</button></p>
            )}
          </main>

          <aside className={`${glass} order-3 p-4`}>
            <p className="mb-3 text-sm text-white/70">{p.joined ? `In the room · ${p.members.length}` : "Joining…"}</p>
            <ul className="flex gap-3 overflow-x-auto lg:max-h-[60vh] lg:flex-col lg:overflow-y-auto">
              {p.members.map((m) => (
                <li key={m.id}>
                  <button type="button" disabled={m.id === p.meId} onClick={() => p.onSelect(m.id)} className="flex items-center gap-3 text-left">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-emerald-400 bg-white/10">{m.name.slice(0, 2).toUpperCase()}</span>
                    <span className="min-w-0 text-sm">
                      <span className="block truncate">{m.id === p.meId ? "You" : m.name}</span>
                      <span className="block text-xs text-white/60">{m.status}</span>
                      {m.goal && <span className="block max-w-36 truncate text-xs text-amber-200">🎯 {String(m.goal).slice(0, 80)}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        </div>

        {showChat && p.textEnabled && (
          <div className={`${glass} mx-auto w-full max-w-xl space-y-2 p-3`}>
            <ul className="max-h-40 space-y-1 overflow-y-auto text-sm">
              {p.chat.map((c) => <li key={c.key} className="break-words"><b>{p.nameOf(c.from)}</b> {c.text}</li>)}
            </ul>
            {quiet ? <p className="text-xs text-white/60">Chat opens at the break, or switch to Discussion.</p> : (
              <div className="flex gap-2">
                <input value={draft} maxLength={200} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()}
                  aria-label="Message" placeholder="Say something" className="min-w-0 flex-1 rounded-full bg-white/10 px-4 py-2 text-sm" />
                <button type="button" className={pill} onClick={send}>Send</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
