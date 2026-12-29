import { useEffect, useRef, useState } from "react";

const FOCUS = 1500;
const CYCLE = 1800;
const RESULTS = [["Done", "🏆 I finished"], ["Partly", "🌱 I made progress on"], ["Not yet", "💪 I’ll try again"]] as const;

export function StudyPanel({ onGoal, onShare, canShare }: { onGoal: (goal: string) => void; onShare: (text: string) => void; canShare: boolean }) {
  const [now, setNow] = useState(Date.now());
  const [goal, setGoal] = useState("");
  const [locked, setLocked] = useState(false);
  const [review, setReview] = useState(false);
  const startedIn = useRef(0);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const seconds = now / 1000;
  const cycle = seconds % CYCLE;
  const focusing = cycle < FOCUS;
  const left = Math.floor((focusing ? FOCUS : CYCLE) - cycle);
  const done = focusing ? cycle / FOCUS : (cycle - FOCUS) / (CYCLE - FOCUS);

  // ask once the focus block that was running when the goal was set has ended
  useEffect(() => {
    if (locked && seconds >= startedIn.current) setReview(true);
  }, [locked, seconds]);

  function start() {
    const base = Math.floor(seconds / CYCLE) * CYCLE;
    startedIn.current = base + FOCUS + (focusing ? 0 : CYCLE);
    setLocked(true);
    onGoal(goal.trim());
  }

  function finish(prefix: string | null) {
    if (prefix) onShare(`${prefix}: ${goal.trim()}`);
    setGoal("");
    setLocked(false);
    setReview(false);
    onGoal("");
  }

  return (
    <div className="space-y-4 rounded-3xl border bg-card p-6 text-center">
      <div className="mx-auto grid size-40 place-items-center rounded-full"
        style={{ background: `conic-gradient(var(--primary) ${done * 360}deg, var(--muted) 0)` }}>
        <div className="grid size-32 place-items-center content-center rounded-full bg-card">
          <p className="font-serif text-4xl tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
          <p className="text-xs text-muted-foreground">{focusing ? "Focus" : "Break"}</p>
        </div>
      </div>

      {review ? (
        <div className="space-y-3">
          <p className="font-medium">Time’s up. Did you finish “{goal}”?</p>
          <div className="flex flex-wrap justify-center gap-2">
            {RESULTS.map(([label, prefix]) => (
              <button key={label} type="button" onClick={() => finish(canShare ? prefix : null)}
                className="rounded-full border px-4 py-2 text-sm hover:border-primary">
                {label}{canShare && " · share"}
              </button>
            ))}
            <button type="button" onClick={() => finish(null)} className="px-3 text-sm text-muted-foreground">Keep private</button>
          </div>
        </div>
      ) : locked ? (
        <p className="text-sm">🎯 {goal}{" "}
          <button type="button" className="text-muted-foreground underline" onClick={() => setReview(true)}>I’m done early</button>
        </p>
      ) : (
        <div className="space-y-2">
          <div className="flex gap-2">
            <input value={goal} maxLength={80} onChange={(e) => setGoal(e.target.value)} aria-label="Your study goal"
              placeholder="What will you finish?" className="min-w-0 flex-1 rounded-full border bg-background px-4 py-2 text-sm" />
            <button type="button" disabled={!goal.trim()} onClick={start}
              className="rounded-full bg-primary px-4 text-sm text-primary-foreground disabled:opacity-50">Set goal</button>
          </div>
          <p className="text-xs text-muted-foreground">People in this room can see your goal.</p>
        </div>
      )}
    </div>
  );
}
