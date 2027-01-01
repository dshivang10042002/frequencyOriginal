import { useState } from "react";

export type Round = { id: number; from: string; kind: "trivia" | "poll" | "battle"; q: string; options: string[]; answer?: number };

const TRIVIA: [string, string[], number][] = [
  ["“Tum Hi Ho” is from which film?", ["Aashiqui 2", "Kabir Singh", "Yeh Jawaani Hai Deewani", "Rockstar"], 0],
  ["What was KK’s debut solo album?", ["Humsafar", "Pal", "Aasman", "Yaaron"], 1],
  ["“Channa Mereya” is from which film?", ["Tamasha", "Barfi!", "Ae Dil Hai Mushkil", "Raees"], 2],
  ["Who composed the music for “Roja”?", ["Pritam", "Anu Malik", "Ilaiyaraaja", "A. R. Rahman"], 3],
  ["“Kesariya” is from which film?", ["Brahmāstra", "Shershaah", "Laal Singh Chaddha", "Jawan"], 0],
  ["Which band recorded “Bohemian Rhapsody”?", ["The Beatles", "Queen", "Pink Floyd", "U2"], 1],
];
const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

export function MusicGames({ round, votes, meId, songs, nameOf, onStart, onVote }: {
  round: Round | null; votes: Record<string, number>; meId: string | undefined; songs: string[];
  nameOf: (id: string) => string; onStart: (r: Pick<Round, "kind" | "q" | "options" | "answer">) => void; onVote: (n: number) => void;
}) {
  const [poll, setPoll] = useState("");
  const mine = meId ? votes[meId] : undefined;
  const total = Object.keys(votes).length;
  const button = "rounded-full border border-white/20 px-3 py-1.5 text-xs disabled:opacity-40";

  function trivia() {
    const [q, options, answer] = shuffle(TRIVIA.filter((t) => t[0] !== round?.q))[0]!;
    onStart({ kind: "trivia", q, options, answer });
  }
  // "Question | option | option" builds a custom poll
  function startPoll() {
    const [q, ...options] = poll.split("|").map((s) => s.trim().slice(0, 100)).filter(Boolean);
    if (!q || options.length < 2) return;
    onStart({ kind: "poll", q, options: options.slice(0, 4) });
    setPoll("");
  }

  return (
    <details className="rounded-2xl border border-white/15 p-3 text-sm">
      <summary className="cursor-pointer font-medium">Music games {round && "· round live"}</summary>
      <div className="mt-3 space-y-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} onClick={trivia}>Artist trivia</button>
          <button type="button" className={button} disabled={songs.length < 2}
            onClick={() => onStart({ kind: "battle", q: "Playlist battle: which song wins?", options: shuffle(songs).slice(0, 2) })}>Playlist battle</button>
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); startPoll(); }}>
          <input value={poll} onChange={(e) => setPoll(e.target.value)} aria-label="New poll" placeholder="Poll: Question | Option A | Option B"
            className="min-w-0 flex-1 rounded-lg bg-white/10 px-3 py-2 text-xs outline-none" />
          <button type="submit" className={button}>Ask</button>
        </form>
        {round && (
          <div className="space-y-2">
            <p className="text-xs text-white/60">Started by {nameOf(round.from)} · {total} vote{total === 1 ? "" : "s"}</p>
            <p className="font-medium">{round.q}</p>
            {round.options.map((option, n) => {
              const count = Object.values(votes).filter((v) => v === n).length;
              const show = mine !== undefined;
              const tone = show && round.kind === "trivia" ? (n === round.answer ? "border-emerald-400" : mine === n ? "border-rose-400" : "border-white/15") : "border-white/15";
              return (
                <button key={n} type="button" disabled={show} onClick={() => onVote(n)} className={`relative block w-full overflow-hidden rounded-lg border px-3 py-2 text-left ${tone}`}>
                  {show && <span className="absolute inset-y-0 left-0 bg-sky-400/25" style={{ width: `${total ? (count / total) * 100 : 0}%` }} />}
                  <span className="relative flex justify-between gap-2"><span>{option}</span>{show && <b>{count}</b>}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </details>
  );
}
