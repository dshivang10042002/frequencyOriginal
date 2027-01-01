import { ArrowLeft, Check, Heart, SendHorizontal, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { YouTubeSync, type Sync } from "@/components/ambient/YouTubeSync";
import { MusicGames, type Round } from "@/components/ambient/MusicGames";
import { TasteCard } from "@/components/ambient/TasteCard";
import { photoUrl } from "@/components/ambient/Scene";
import { supabase } from "@/integrations/supabase/client";

type Item = { id: string; added_by: string; kind: string; ref: string; title: string; approved: boolean; music_votes: { user_id: string }[] };
type Props = {
  round: Round | null; votes: Record<string, number>; onRound: (r: Pick<Round, "kind" | "q" | "options" | "answer">) => void; onVote: (n: number) => void;
  deviceHint: string;
  sync: Sync | null; onSync: (s: Omit<Sync, "from" | "at">) => void; hostOnly: boolean;
  roomId: string; title: string; meId: string | undefined; isHost: boolean; version: number; onQueueChange: () => void;
  members: { id: string; name: string }[]; chat: { key: string; from: string; text: string }[]; nameOf: (id: string) => string;
  textEnabled: boolean; voice: ReactNode; extras: ReactNode; onSend: (t: string) => void; onSelect: (id: string) => void; onLeave: () => void;
};

function parse(link: string) {
  const yt = link.match(/(?:youtu\.be\/|(?:music\.|www\.|m\.)?youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/))([\w-]{11})/);
  if (yt) return { kind: "youtube", ref: yt[1]!, oembed: `https://www.youtube.com/oembed?format=json&url=https://youtu.be/${yt[1]}` };
  const sp = link.match(/open\.spotify\.com\/(?:intl-\w+\/)?(track|album|playlist)\/([A-Za-z0-9]{22})/);
  if (sp) return { kind: "spotify", ref: `${sp[1]}/${sp[2]}`, oembed: `https://open.spotify.com/oembed?url=https://open.spotify.com/${sp[1]}/${sp[2]}` };
  return null;
}
const panel = "rounded-3xl border border-white/10 bg-slate-950/70 p-4 backdrop-blur-xl";

export function MusicRoom(p: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [current, setCurrent] = useState<Item | null>(null);
  const [link, setLink] = useState("");
  const [draft, setDraft] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase.from("music_queue").select("*, music_votes(user_id)").eq("room", p.roomId).order("created_at");
    const list = ((data ?? []) as unknown as Item[]).sort((a, b) => b.music_votes.length - a.music_votes.length);
    setItems(list);
    setCurrent((c) => (c && list.some((i) => i.id === c.id) ? c : (list.find((i) => i.approved) ?? null)));
  }, [p.roomId]);
  useEffect(() => void load(), [load, p.version]);

  const [isDj, setDj] = useState(false);
  const live = p.sync && p.sync.from !== p.meId ? p.sync : null;
  const followed = live ? items.find((i) => i.id === live.item && i.approved) : undefined;
  const shown = !isDj && followed ? followed : current;
  // someone else took over
  useEffect(() => { if (live && !p.isHost) setDj(false); }, [live, p.isHost]);

  const report = (playing: boolean, position: number) => {
    if (shown?.kind === "youtube") p.onSync({ item: shown.id, ref: shown.ref, playing, position });
  };
  function next() {
    const list = items.filter((i) => i.approved && i.kind === "youtube");
    setCurrent(list[(list.findIndex((i) => i.id === shown?.id) + 1) % list.length] ?? null);
  }

  async function change(query: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await query;
    if (error) return void toast.error(error.message);
    await load();
    p.onQueueChange();
  }

  async function add() {
    const track = parse(link.trim());
    if (!track) return void toast.error("Paste a YouTube, YouTube Music or Spotify link");
    const title = await fetch(track.oembed).then((r) => r.json()).then((j) => String(j.title).slice(0, 150)).catch(() => `${track.kind} link`);
    await change(supabase.from("music_queue").insert({ room: p.roomId, kind: track.kind, ref: track.ref, title }));
    setLink("");
  }

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-slate-950 text-white">
      <img src={photoUrl("music")} alt="" className="fixed inset-0 size-full object-cover opacity-30" />
      <div className="relative mx-auto max-w-7xl space-y-4 p-4">
        <header className="flex items-center gap-3">
          <button type="button" aria-label="Leave room" onClick={p.onLeave} className="rounded-full bg-white/10 p-3"><ArrowLeft className="size-5" /></button>
          <div className="min-w-0 flex-1"><h1 className="truncate text-lg font-semibold">{p.title}</h1><p className="text-xs text-emerald-300">{p.members.length} listening</p></div>
          <div className="flex -space-x-2">
            {p.members.slice(0, 6).map((m) => (
              <button key={m.id} type="button" title={m.name} disabled={m.id === p.meId} onClick={() => p.onSelect(m.id)}
                className="grid size-9 place-items-center rounded-full border-2 border-slate-950 bg-teal-600 text-sm font-semibold">{m.name.slice(0, 1).toUpperCase()}</button>
            ))}
          </div>
        </header>
        <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr_18rem]">
          <main className={`${panel} space-y-3 lg:order-2`}>
            {!shown ? <p className="grid min-h-64 place-items-center text-center text-white/60">Add a link to start the music.</p> : shown.kind === "youtube" ? (
              <YouTubeSync videoId={shown.ref} isDj={isDj} sync={live} onReport={report} onEnded={next} />
            ) : (
              <>
                <iframe key={shown.id} title={shown.title} src={`https://open.spotify.com/embed/${shown.ref}`} height={352} className="w-full rounded-2xl" allow="autoplay; encrypted-media" />
                <a href="https://accounts.spotify.com/login" target="_blank" rel="noreferrer" className="inline-block rounded-full bg-emerald-400 px-4 py-2 text-sm font-semibold text-black">Log in to Spotify</a>
                <p className="text-xs text-white/60">Log in on Spotify’s site, then reload. Without it you may hear only previews.</p>
              </>
            )}
            {shown && <p className="font-medium">{shown.title}<span className="block text-xs text-white/60">Added by {p.nameOf(shown.added_by)}</span></p>}
            <section className="space-y-2 rounded-2xl border border-white/15 p-3 text-sm">
              <h2 className="font-semibold">👥 People in this room ({p.members.length})</h2>
              {p.members.length === 0 ? <p className="text-xs text-amber-300">Not connected yet. If this stays, reload the page.</p> : (
                <ul className="flex flex-wrap gap-2">
                  {p.members.map((m) => (
                    <li key={m.id}>
                      <button type="button" disabled={m.id === p.meId} onClick={() => p.onSelect(m.id)} className="flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3">
                        <span className="grid size-8 place-items-center rounded-full bg-teal-600 font-semibold">{m.name.slice(0, 1).toUpperCase()}</span>
                        {m.id === p.meId ? `${m.name} (you)` : m.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="space-y-2 rounded-2xl border border-sky-400/40 p-3 text-sm">
              <h2 className="font-semibold">🎧 Sync: listen together</h2>
              {p.isHost || (!p.hostOnly && (!live || isDj)) ? (
                <>
                  <div className="flex gap-2">
                    <button type="button" aria-pressed={isDj} onClick={() => setDj(!isDj)} className="rounded-full border border-white/20 px-4 py-2 aria-pressed:bg-sky-400 aria-pressed:text-black">
                      {isDj ? "You’re the DJ · stop" : "Be the DJ"}
                    </button>
                    {isDj && <button type="button" onClick={next} className="rounded-full border border-white/20 px-4 py-2">Next ⏭</button>}
                  </div>
                  <p className="text-xs text-white/60">{shown?.kind === "youtube" ? "Everyone follows your YouTube play, pause and position." : "Add and select a YouTube song. Sync doesn’t work with Spotify."}</p>
                </>
              ) : (
                <p className="text-xs text-white/60">{live ? `Synced with ${p.nameOf(live.from)}. Press play once to join.` : "Waiting for the room host to start as DJ."}</p>
              )}
            </section>
            <section className="space-y-1 rounded-2xl border border-emerald-400/40 p-3 text-sm">
              <h2 className="font-semibold">📁 Device playback</h2>
              <p className="text-xs text-white/60">{p.deviceHint}</p>
            </section>
            {p.voice}
            <MusicGames round={p.round} votes={p.votes} meId={p.meId} songs={items.filter((i) => i.approved).map((i) => i.title)} nameOf={p.nameOf} onStart={p.onRound} onVote={p.onVote} />
            <TasteCard meId={p.meId} members={p.members} />
            {p.extras}
          </main>

          <section className={`${panel} space-y-3 lg:order-1`}>
            <h2 className="font-semibold">Queue</h2>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="YouTube or Spotify link" aria-label="Song link" className="min-w-0 flex-1 rounded-full bg-white/10 px-4 text-sm outline-none" />
              <button type="submit" className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-semibold text-black">Add</button>
            </form>
            <ul className="max-h-96 space-y-2 overflow-y-auto">
              {items.map((i) => {
                const voted = i.music_votes.some((v) => v.user_id === p.meId);
                return (
                  <li key={i.id} className={`flex items-center gap-2 rounded-2xl p-2 ${current?.id === i.id ? "bg-teal-500/25" : "bg-white/5"}`}>
                    <button type="button" disabled={!i.approved} onClick={() => setCurrent(i)} title={!isDj && live ? "The DJ is choosing" : undefined} className="min-w-0 flex-1 text-left text-sm">
                      <span className="block truncate">{i.title}</span><span className="text-xs text-white/50">{i.kind}{!i.approved && " · waiting for host"}</span>
                    </button>
                    {!i.approved && p.isHost && <button type="button" aria-label="Approve" onClick={() => void change(supabase.from("music_queue").update({ approved: true }).eq("id", i.id))}><Check className="size-4" /></button>}
                    {i.approved && (
                      <button type="button" aria-label="Vote" aria-pressed={voted} className="flex items-center gap-1 text-xs"
                        onClick={() => void change(voted ? supabase.from("music_votes").delete().eq("track_id", i.id).eq("user_id", p.meId!) : supabase.from("music_votes").insert({ track_id: i.id }))}>
                        <Heart className={`size-4 ${voted ? "fill-emerald-400 text-emerald-400" : ""}`} />{i.music_votes.length}
                      </button>
                    )}
                    {(p.isHost || i.added_by === p.meId) && <button type="button" aria-label="Remove" onClick={() => void change(supabase.from("music_queue").delete().eq("id", i.id))}><Trash2 className="size-4 text-white/50" /></button>}
                  </li>
                );
              })}
            </ul>
          </section>

          {p.textEnabled && (
            <section className={`${panel} space-y-3 lg:order-3`}>
              <h2 className="font-semibold">Chat</h2>
              <ul className="max-h-96 min-h-40 space-y-2 overflow-y-auto text-sm">
                {p.chat.map((c) => <li key={c.key} className="break-words"><b className="text-sky-300">{p.nameOf(c.from)}</b> {c.text}</li>)}
              </ul>
              <div className="flex gap-2">{["🔥", "❤️", "👏", "🎶"].map((r) => <button key={r} type="button" onClick={() => p.onSend(r)} className="rounded-full bg-white/10 px-3 py-1">{r}</button>)}</div>
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); p.onSend(draft); setDraft(""); }}>
                <input value={draft} maxLength={200} onChange={(e) => setDraft(e.target.value)} aria-label="Message" placeholder="Message" className="min-w-0 flex-1 rounded-full bg-white/10 px-4 text-sm outline-none" />
                <button type="submit" aria-label="Send" className="p-2"><SendHorizontal className="size-5" /></button>
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
