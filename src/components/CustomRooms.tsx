import { useEffect, useState } from "react";
import { toast } from "sonner";
import { photoUrl } from "@/components/ambient/Scene";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type CustomRoom = Database["public"]["Tables"]["ambient_rooms"]["Row"];
const field = "w-full rounded-xl border bg-background px-3 py-2 text-sm";

export function CustomRooms({ onEnter }: { onEnter: (r: CustomRoom) => void }) {
  const [rooms, setRooms] = useState<CustomRoom[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: "", description: "", category: "chill", kind: "quick", visibility: "public", voice: true, text: true });

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    if (code) {
      window.history.replaceState(null, "", window.location.pathname);
      void supabase.rpc("join_ambient_room", { _code: code }).then(({ data, error }) =>
        error ? toast.error(error.message) : onEnter(data));
    }
    void supabase.from("ambient_rooms").select("*").eq("closed", false)
      .order("created_at", { ascending: false }).limit(30)
      .then(({ data }) => setRooms((data ?? []).filter((r) => !r.expires_at || Date.parse(r.expires_at) > Date.now())));
  }, []);

  async function create() {
    setBusy(true);
    const { data, error } = await supabase.rpc("create_ambient_room", {
      _name: f.name, _description: f.description, _category: f.category, _kind: f.kind,
      _visibility: f.visibility, _voice: f.voice, _text: f.text,
    });
    setBusy(false);
    if (error) toast.error(error.code === "23514" ? "Name needs 3 to 40 characters." : error.message);
    else onEnter(data);
  }

  const select = (key: "category" | "kind" | "visibility", label: string, options: [string, string][]) => (
    <label className="text-sm">{label}
      <select className={field} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl">Community rooms</h2>
        <button type="button" onClick={() => setOpen(!open)} className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground">
          {open ? "Cancel" : "+ Create a room"}
        </button>
      </div>
      {open && (
        <div className="grid gap-3 rounded-3xl border bg-card p-5 sm:grid-cols-2">
          <input className={field} maxLength={40} placeholder="Room name" aria-label="Room name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className={field} maxLength={140} placeholder="What’s it for?" aria-label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          {select("category", "Type", [["chill", "Chill"], ["study", "Study"], ["night", "Night"], ["gaming", "Gaming"], ["music", "Music"]])}
          {select("kind", "Duration", [["quick", "Quick (3 hours)"], ["community", "Community (permanent)"]])}
          {select("visibility", "Who can join", [["public", "Anyone"], ["friends", "Friends"], ["invite", "Invite link only"]])}
          <div className="flex items-end gap-4 text-sm">
            <label><input type="checkbox" checked={f.voice} onChange={(e) => setF({ ...f, voice: e.target.checked })} /> Voice</label>
            <label><input type="checkbox" checked={f.text} onChange={(e) => setF({ ...f, text: e.target.checked })} /> Text chat</label>
          </div>
          <button type="button" disabled={busy || f.name.trim().length < 3} onClick={() => void create()}
            className="rounded-full bg-primary p-3 text-sm font-medium text-primary-foreground disabled:opacity-50 sm:col-span-2">
            Create room
          </button>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {rooms.map((r) => (
          <button key={r.id} type="button" onClick={() => onEnter(r)} className="overflow-hidden rounded-3xl border bg-card text-left transition hover:-translate-y-0.5 hover:border-primary">
            <img src={photoUrl(r.category, 600)} alt="" loading="lazy" className="h-32 w-full object-cover" />
            <span className="block p-4">
            <b>{r.name}</b>
            <span className="block text-sm text-muted-foreground">{r.description}</span>
            <span className="mt-2 block text-xs text-muted-foreground">{r.category} · {r.kind} · {r.visibility}</span>
            </span>
          </button>
        ))}
        {rooms.length === 0 && <p className="text-sm text-muted-foreground">No rooms yet. Create the first one.</p>}
      </div>
    </section>
  );
}

export function HostBar({ room, onClosed }: { room: CustomRoom; onClosed: () => void }) {
  async function invite() {
    const { data } = await supabase.from("ambient_room_codes").select("code").eq("room_id", room.id).single();
    if (!data) return void toast.error("Could not get the invite link");
    const link = `${window.location.origin}/world?code=${data.code}`;
    await navigator.clipboard.writeText(link).then(() => toast.success("Invite link copied"), () => toast.error(link));
  }
  async function close() {
    if (!window.confirm("Close this room for everyone?")) return;
    const { error } = await supabase.from("ambient_rooms").update({ closed: true }).eq("id", room.id);
    if (error) toast.error("Could not close the room");
    else onClosed();
  }
  return (
    <div className="flex gap-2 text-sm">
      <button type="button" className="rounded-full border bg-card px-4 py-2" onClick={() => void invite()}>Copy invite link</button>
      <button type="button" className="rounded-full border bg-card px-4 py-2 text-destructive" onClick={() => void close()}>Close room</button>
    </div>
  );
}
