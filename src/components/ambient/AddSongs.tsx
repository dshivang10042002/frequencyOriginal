import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export type Track = { kind: "youtube" | "spotify"; ref: string; title: string };
type Result = { id: string; title: string; channel: string; thumb: string };

function readRecent(): Track[] {
  try { return JSON.parse(localStorage.getItem("music-recent") ?? "[]") as Track[]; } catch { return []; }
}

export function AddSongs({ onAdd, parse }: { onAdd: (t: Track) => void; parse: (link: string) => { kind: string; ref: string; oembed: string } | null }) {
  const [text, setText] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState(readRecent);

  function add(track: Track) {
    onAdd(track);
    const next = [track, ...recent.filter((t) => t.ref !== track.ref)].slice(0, 5);
    setRecent(next);
    try { localStorage.setItem("music-recent", JSON.stringify(next)); } catch { /* optional */ }
    setResults([]);
    setText("");
  }

  async function submit() {
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    const link = parse(value);
    if (link) {
      const title = await fetch(link.oembed).then((r) => r.json()).then((j) => String(j.title).slice(0, 150)).catch(() => `${link.kind} link`);
      add({ kind: link.kind as Track["kind"], ref: link.ref, title });
    } else {
      const { data, error } = await supabase.functions.invoke("youtube-search", { body: { q: value } });
      if (error) {
        const detail = await (error as { context?: Response }).context?.json().catch(() => null);
        toast.error(detail?.error ?? "Search failed");
      } else {
        setResults(data.results);
        if (!data.results.length) toast("No songs found");
      }
    }
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <form className="flex items-center gap-2 rounded-full bg-white/10 pl-4 pr-1" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Search className="size-4 text-white/50" />
        <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Search songs" placeholder="Search a song or paste a link" className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" />
        <button type="submit" disabled={busy} className="rounded-full bg-emerald-400 px-3 py-1.5 text-sm font-semibold text-black disabled:opacity-50">{busy ? "…" : "Go"}</button>
      </form>
      {results.map((r) => (
        <button key={r.id} type="button" onClick={() => add({ kind: "youtube", ref: r.id, title: r.title })} className="flex w-full items-center gap-2 rounded-xl p-1.5 text-left hover:bg-white/10">
          <img src={r.thumb} alt="" className="h-10 w-14 rounded-md object-cover" />
          <span className="min-w-0 flex-1 text-sm"><span className="block truncate">{r.title}</span><span className="block truncate text-xs text-white/50">{r.channel} · YouTube</span></span>
          <Plus className="size-4 text-emerald-300" />
        </button>
      ))}
      {results.length === 0 && recent.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {recent.map((t) => <button key={t.ref} type="button" onClick={() => add(t)} title={t.title} className="max-w-36 shrink-0 truncate rounded-full border border-white/15 px-3 py-1 text-xs">+ {t.title}</button>)}
        </div>
      )}
    </div>
  );
}
