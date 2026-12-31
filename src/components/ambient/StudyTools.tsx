import { useEffect, useRef, useState } from "react";

export type Stroke = { from: string; points: string };
export type Exam = { from: string; id: number; q: string; options: string[]; answer: number };

export function Whiteboard({ strokes, onStroke, onClear }: { strokes: Stroke[]; onStroke: (points: string) => void; onClear: () => void }) {
  const [line, setLine] = useState<string[]>([]);
  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return `${Math.round(((e.clientX - r.left) / r.width) * 400)},${Math.round(((e.clientY - r.top) / r.height) * 300)}`;
  };
  const end = () => { if (line.length > 1) onStroke(line.join(" ")); setLine([]); };
  return (
    <div className="space-y-2">
      <svg viewBox="0 0 400 300" className="w-full touch-none rounded-xl bg-white" aria-label="Shared whiteboard"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setLine([point(e)]); }}
        onPointerMove={(e) => { if (line.length) { const next = point(e); setLine((l) => (l.length < 300 ? [...l, next] : l)); } }}
        onPointerUp={end} onPointerCancel={end}>
        {[...strokes.map((s) => s.points), line.join(" ")].map((p, i) => <polyline key={i} points={p} fill="none" stroke="#111" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />)}
      </svg>
      <button type="button" className="rounded-full border border-white/20 px-3 py-1 text-sm" onClick={() => window.confirm("Clear the board for everyone?") && onClear()}>Clear board</button>
    </div>
  );
}

export function ExamQuiz({ exam, onAsk, asker }: { exam: Exam | null; onAsk: (e: Omit<Exam, "from" | "id">) => void; asker: string }) {
  const [form, setForm] = useState({ q: "", options: ["", "", "", ""], answer: 0 });
  const [pick, setPick] = useState<number | null>(null);
  const score = useRef({ right: 0, total: 0 });
  useEffect(() => setPick(null), [exam?.id]);
  const field = "w-full rounded-lg bg-white/10 px-3 py-2 text-sm outline-none";
  const ready = form.q.trim() && form.options.every((o) => o.trim());
  return (
    <div className="space-y-3 text-sm">
      {exam && (
        <div className="space-y-2">
          <p className="text-xs text-white/60">{asker} asks · your score {score.current.right}/{score.current.total}</p>
          <p className="font-medium">{exam.q}</p>
          {exam.options.map((o, n) => (
            <button key={n} type="button" disabled={pick !== null} className={`${field} text-left ${pick !== null && n === exam.answer ? "!bg-emerald-500/50" : pick === n ? "!bg-rose-500/50" : ""}`}
              onClick={() => { setPick(n); score.current.total++; if (n === exam.answer) score.current.right++; }}>{o}</button>
          ))}
        </div>
      )}
      <form className="space-y-2 border-t border-white/10 pt-3" onSubmit={(e) => { e.preventDefault(); if (ready) { onAsk(form); setForm({ q: "", options: ["", "", "", ""], answer: 0 }); } }}>
        <p className="font-medium">Ask the room</p>
        <input className={field} maxLength={200} placeholder="Question" value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} />
        {form.options.map((o, n) => (
          <label key={n} className="flex items-center gap-2">
            <input type="radio" name="answer" checked={form.answer === n} onChange={() => setForm({ ...form, answer: n })} aria-label={`Option ${n + 1} is correct`} />
            <input className={field} maxLength={80} placeholder={`Option ${n + 1}`} value={o} onChange={(e) => setForm({ ...form, options: form.options.map((x, i) => (i === n ? e.target.value : x)) })} />
          </label>
        ))}
        <button type="submit" disabled={!ready} className="rounded-full bg-white px-4 py-2 font-medium text-black disabled:opacity-40">Send question</button>
      </form>
    </div>
  );
}
