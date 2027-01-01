import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { CustomRoom } from "@/components/CustomRooms";
import { supabase } from "@/integrations/supabase/client";

type Circle = { id: string; owner_id: string; name: string; next_at: string | null; study_circle_members: { user_id: string; approved: boolean; profiles: { display_name: string | null; username: string | null } | null }[] };

export function FocusCircles({ onEnter }: { onEnter: (r: CustomRoom) => void }) {
  const [circles, setCircles] = useState<Circle[]>([]);
  const [me, setMe] = useState("");
  const [name, setName] = useState("");
  const load = useCallback(async () => {
    const [u, c] = await Promise.all([supabase.auth.getUser(), supabase.from("study_circles").select("*, study_circle_members(user_id, approved, profiles(display_name, username))").limit(30)]);
    setMe(u.data.user?.id ?? "");
    setCircles((c.data ?? []) as unknown as Circle[]);
  }, []);
  useEffect(() => void load(), [load]);

  async function run(query: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await query;
    if (error) toast.error(error.message);
    await load();
  }
  const enter = (c: Circle) => onEnter({ id: c.id, owner_id: "", name: c.name, description: "Focus Circle", category: "study", kind: "community",
    visibility: "invite", voice_enabled: true, text_enabled: true, closed: false, expires_at: null, created_at: "" });
  const small = "rounded-full border px-3 py-1.5 text-sm";

  return (
    <section className="space-y-3">
      <h2 className="font-serif text-2xl">Focus Circles</h2>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void run(supabase.from("study_circles").insert({ name: name.trim() })).then(() => setName("")); }}>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="New circle, e.g. UPSC mornings" aria-label="Circle name" className="min-w-0 flex-1 rounded-full border bg-background px-4 text-sm" />
        <button type="submit" disabled={name.trim().length < 3} className={small}>Create</button>
      </form>
      <div className="grid gap-3 sm:grid-cols-2">
        {circles.map((c) => {
          const mine = c.study_circle_members.find((m) => m.user_id === me);
          const member = mine?.approved === true;
          const owner = c.owner_id === me;
          return (
            <div key={c.id} className="space-y-2 rounded-2xl border bg-card p-4">
              <b>{c.name}</b>
              <p className="text-xs text-muted-foreground">{c.study_circle_members.filter((m) => m.approved).length}/8 members{c.next_at && ` · next: ${new Date(c.next_at).toLocaleString()}`}</p>
              <div className="flex flex-wrap gap-2">
                {member ? <button type="button" className={`${small} bg-primary text-primary-foreground`} onClick={() => enter(c)}>Enter</button>
                  : !mine && <button type="button" className={small} onClick={() => void run(supabase.from("study_circle_members").insert({ circle_id: c.id }))}>Ask to join</button>}
                {mine && !member && <button type="button" className={small} onClick={() => void run(supabase.from("study_circle_members").delete().eq("circle_id", c.id).eq("user_id", me))}>Requested · cancel</button>}
                {member && !owner && <button type="button" className={small} onClick={() => void run(supabase.from("study_circle_members").delete().eq("circle_id", c.id).eq("user_id", me))}>Leave</button>}
                {owner && <input type="datetime-local" aria-label="Schedule next session" className="rounded-full border bg-background px-2 text-xs"
                  onChange={(e) => e.target.value && void run(supabase.from("study_circles").update({ next_at: new Date(e.target.value).toISOString() }).eq("id", c.id))} />}
              </div>
              {owner && (
                <button type="button" className={`${small} text-destructive`} onClick={() => {
                  if (window.confirm(`Delete “${c.name}”? This removes it for all members and can’t be undone.`))
                    void run(supabase.from("study_circles").delete().eq("id", c.id));
                }}>Delete circle</button>
              )}
              {owner && c.study_circle_members.filter((m) => m.user_id !== me).map((m) => {
                const who = m.profiles?.display_name || m.profiles?.username || "Member";
                const row = () => supabase.from("study_circle_members");
                return (
                  <div key={m.user_id} className="flex items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{who}{!m.approved && " · wants to join"}</span>
                    {!m.approved && <button type="button" className={small} onClick={() => void run(row().update({ approved: true }).eq("circle_id", c.id).eq("user_id", m.user_id))}>Approve</button>}
                    <button type="button" className={`${small} text-destructive`} onClick={() => window.confirm(`${m.approved ? "Remove" : "Decline"} ${who}?`) && void run(row().delete().eq("circle_id", c.id).eq("user_id", m.user_id))}>
                      {m.approved ? "Remove" : "Decline"}
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}
