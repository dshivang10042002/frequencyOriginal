export type Poll = { id: number; from: string; options: { item: string; title: string }[] };

export function NextPoll({ poll, votes, meId, isDj, canStart, onStart, onVote, onPick, onClose }: {
  poll: Poll | null; votes: Record<string, number>; meId: string | undefined; isDj: boolean; canStart: boolean;
  onStart: () => void; onVote: (n: number) => void; onPick: (item: string) => void; onClose: () => void;
}) {
  if (!poll)
    return isDj ? (
      <button type="button" disabled={!canStart} onClick={onStart} className="w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-400 p-3 text-sm font-semibold text-black disabled:opacity-40">
        {canStart ? "🗳 Ask the room: what’s next?" : "Queue 2 more YouTube songs to start a poll"}
      </button>
    ) : null;

  const counts = poll.options.map((_, n) => Object.values(votes).filter((v) => v === n).length);
  const total = Object.keys(votes).length;
  const top = counts.indexOf(Math.max(...counts));
  const mine = meId ? votes[meId] : undefined;
  return (
    <section className="space-y-2 rounded-3xl border border-white/20 bg-white/10 p-4 text-sm backdrop-blur-2xl" aria-live="polite">
      <h2 className="font-semibold">What should play next? <span className="text-xs text-white/60">{total} vote{total === 1 ? "" : "s"}</span></h2>
      {poll.options.map((o, n) => (
        <button key={o.item} type="button" onClick={() => onVote(n)} aria-pressed={mine === n}
          className="relative block w-full overflow-hidden rounded-2xl border border-white/15 px-3 py-2.5 text-left transition aria-pressed:border-emerald-300">
          <span className="absolute inset-y-0 left-0 bg-emerald-400/25 transition-all duration-500" style={{ width: `${total ? (counts[n]! / total) * 100 : 0}%` }} />
          <span className="relative flex gap-2"><span className="min-w-0 flex-1 truncate">{o.title}</span><b>{counts[n]}</b></span>
        </button>
      ))}
      {isDj && (
        <div className="flex gap-2">
          <button type="button" onClick={() => onPick(poll.options[top]!.item)} className="rounded-full bg-emerald-400 px-4 py-2 font-semibold text-black">Play winner now</button>
          <button type="button" onClick={onClose} className="rounded-full border border-white/20 px-4 py-2">Cancel</button>
          <span className="self-center text-xs text-white/50">or it plays when this song ends</span>
        </div>
      )}
    </section>
  );
}
