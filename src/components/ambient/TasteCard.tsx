import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const GENRES = ["Bollywood", "Punjabi", "Indie", "Pop", "Hip-hop", "Lo-fi", "Rock", "Classical", "Devotional", "EDM"];
type Taste = { user_id: string; genres: string[]; artists: string[] };

export function TasteCard({ meId, members }: { meId: string | undefined; members: { id: string; name: string }[] }) {
  const [genres, setGenres] = useState<string[]>([]);
  const [artists, setArtists] = useState("");
  const [visible, setVisible] = useState(false);
  const [others, setOthers] = useState<Taste[]>([]);
  const ids = members.map((m) => m.id).sort().join(",");

  useEffect(() => {
    if (!meId) return;
    void supabase.from("music_taste").select("*").eq("user_id", meId).maybeSingle().then(({ data }) => {
      if (!data) return;
      setGenres(data.genres);
      setArtists(data.artists.join(", "));
      setVisible(data.visible);
    });
  }, [meId]);

  useEffect(() => {
    if (!ids) return;
    void supabase.from("music_taste").select("user_id,genres,artists").in("user_id", ids.split(",")).eq("visible", true)
      .then(({ data }) => setOthers(data ?? []));
  }, [ids]);

  const list = [...new Set(artists.split(",").map((a) => a.trim().slice(0, 40)).filter(Boolean))].slice(0, 10);

  async function save() {
    const { error } = await supabase.from("music_taste").upsert({ user_id: meId!, genres, artists: list, visible });
    if (error) toast.error("Couldn’t save your taste");
    else toast.success("Saved");
  }

  const matches = others
    .filter((o) => o.user_id !== meId)
    .map((o) => ({
      id: o.user_id,
      name: members.find((m) => m.id === o.user_id)?.name ?? "Someone",
      shared: [
        ...o.genres.filter((g) => genres.includes(g)),
        ...o.artists.filter((a) => list.some((x) => x.toLowerCase() === a.toLowerCase())),
      ],
    }))
    .filter((m) => m.shared.length)
    .sort((a, b) => b.shared.length - a.shared.length);

  return (
    <details open className="rounded-2xl border border-amber-300/40 p-3 text-sm">
      <summary className="cursor-pointer font-medium">🎯 Taste matches {matches.length > 0 && `· ${matches.length} match${matches.length > 1 ? "es" : ""} here`}</summary>
      <div className="mt-3 space-y-3">
        <div className="flex flex-wrap gap-2">
          {GENRES.map((g) => (
            <button key={g} type="button" aria-pressed={genres.includes(g)} className="rounded-full border border-white/20 px-3 py-1 text-xs aria-pressed:bg-emerald-400 aria-pressed:text-black"
              onClick={() => setGenres(genres.includes(g) ? genres.filter((x) => x !== g) : [...genres, g].slice(0, 8))}>{g}</button>
          ))}
        </div>
        <input value={artists} onChange={(e) => setArtists(e.target.value)} aria-label="Favourite artists" placeholder="Favourite artists, separated by commas"
          className="w-full rounded-lg bg-white/10 px-3 py-2 outline-none" />
        <label className="flex gap-2 text-xs"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />Share my taste with other signed-in users</label>
        <button type="button" disabled={!meId} onClick={() => void save()} className="rounded-full bg-emerald-400 px-4 py-2 font-medium text-black">Save</button>
        {matches.length === 0 && <p className="text-xs text-white/60">No matches yet. Both people need to save a shared genre or artist with sharing turned on.</p>}
        {matches.map((m) => (
          <p key={m.id}><b>{m.name}</b> <span className="text-white/60">also likes {m.shared.slice(0, 4).join(", ")}</span></p>
        ))}
      </div>
    </details>
  );
}
