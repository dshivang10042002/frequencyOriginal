import { useCallback, useEffect, useState } from "react";

const QUIZ: [string, string[], number][] = [
  ["Capital of Australia?", ["Sydney", "Canberra", "Melbourne", "Perth"], 1],
  ["Which planet is the Red Planet?", ["Venus", "Jupiter", "Mars", "Mercury"], 2],
  ["What is 17 × 6?", ["96", "102", "112", "108"], 1],
  ["Who wrote the Indian national anthem?", ["Tagore", "Bankim Chandra", "Iqbal", "Premchand"], 0],
  ["Gold’s chemical symbol?", ["Ag", "Gd", "Go", "Au"], 3],
];
const TIME = 15_000;
const KEYS = ["1", "2", "3", "4"];

type Player = { id: string; name: string; score: number | null };
type Props = { startedAt: number; players: Player[]; meId: string | undefined; onStart: () => void; onPoints: (n: number) => void };

export function Arena({ startedAt, players, meId, onStart, onPoints }: Props) {
  const [now, setNow] = useState(Date.now());
  const [picks, setPicks] = useState<Record<number, number>>({});
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, []);

  const i = startedAt ? Math.max(0, Math.floor((now - startedAt) / TIME)) : -1;
  const q = QUIZ[i];
  const left = q ? 1 - ((now - startedAt) % TIME) / TIME : 0;

  const answer = useCallback((n: number) => {
    const item = QUIZ[i];
    if (!item || i in picks) return;
    setPicks((p) => ({ ...p, [i]: n }));
    // faster correct answers score more
    if (n === item[2]) onPoints(500 + Math.round(500 * (1 - ((Date.now() - startedAt) % TIME) / TIME)));
  }, [i, picks, startedAt, onPoints]);

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.repeat) return;
      const n = KEYS.indexOf(e.key);
      if (n >= 0) answer(n);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [answer]);

  const ranked = players.filter((p) => p.score !== null).sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 8);

  return (
    <div className="grid gap-3 rounded-2xl bg-[#080b12] p-3 text-white md:grid-cols-[1fr_16rem]">
      <div className="rounded-xl border border-white/10 p-4">
        {q ? (
          <>
            <div className="flex justify-between font-mono text-xs uppercase tracking-widest text-cyan-300">
              <span>Round {i + 1}/{QUIZ.length}</span>
              <span className="tabular-nums">{(left * 15).toFixed(1)}s</span>
            </div>
            <div className="mt-2 h-1 bg-white/10">
              <div className={`h-full origin-left ${left < 0.3 ? "bg-rose-500" : "bg-cyan-400"}`} style={{ transform: `scaleX(${left})` }} />
            </div>
            <p className="py-6 text-2xl font-bold">{q[0]}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {q[1].map((option, n) => (
                <button key={option} type="button" disabled={i in picks} onClick={() => answer(n)}
                  className={`flex items-center gap-3 border-l-4 bg-white/5 p-4 text-left font-semibold transition enabled:hover:bg-white/15 ${
                    i in picks && n === q[2] ? "border-emerald-400 bg-emerald-400/20" : picks[i] === n ? "border-rose-500 bg-rose-500/20" : "border-cyan-400/60"}`}>
                  <kbd className="rounded bg-white/10 px-2 font-mono text-xs">{n + 1}</kbd>{option}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="grid min-h-56 place-items-center content-center gap-3 text-center">
            <p className="text-3xl font-black uppercase italic">{startedAt ? "Match over" : "Quiz Arena"}</p>
            {startedAt > 0 && ranked[0] && <p className="text-amber-300">MVP · {ranked[0].name}</p>}
            <button type="button" onClick={onStart} className="bg-cyan-400 px-8 py-3 font-bold uppercase text-black hover:bg-cyan-300">
              {startedAt ? "Rematch" : "Start match"}
            </button>
            <p className="text-xs text-white/50">Answer with keys 1–4</p>
          </div>
        )}
      </div>
      <ol className="space-y-1 rounded-xl border border-white/10 p-3 text-sm">
        <li className="font-mono text-xs uppercase tracking-widest text-cyan-300">Leaderboard</li>
        {ranked.map((p, n) => (
          <li key={p.id} className={`flex gap-2 px-2 py-1.5 ${p.id === meId ? "bg-cyan-400/20" : "bg-white/5"}`}>
            <span className="w-4 font-mono text-white/50">{n + 1}</span>
            <span className="flex-1 truncate">{p.name}</span>
            <b className="font-mono tabular-nums">{p.score}</b>
          </li>
        ))}
        {ranked.length === 0 && <li className="text-white/50">No scores yet</li>}
      </ol>
    </div>
  );
}
