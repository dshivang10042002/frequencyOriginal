import { SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Message = { key: string; from: string; text: string };

export function GlassChat({ chat, meId, nameOf, onSend }: { chat: Message[]; meId: string | undefined; nameOf: (id: string) => string; onSend: (t: string) => void }) {
  const [draft, setDraft] = useState("");
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [chat.length]);
  const glass = "border border-white/20 bg-white/10 shadow-[inset_0_1px_0_rgb(255_255_255/.25)] backdrop-blur-xl";

  return (
    <section className="relative flex h-[32rem] flex-col overflow-hidden rounded-[2rem] border border-white/20 bg-gradient-to-br from-white/15 via-white/5 to-sky-400/10 p-3 shadow-[0_20px_60px_rgb(0_0_0/.45),inset_0_1px_0_rgb(255_255_255/.35)] backdrop-blur-2xl backdrop-saturate-200">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 size-48 rounded-full bg-emerald-300/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -left-12 size-48 rounded-full bg-fuchsia-400/20 blur-3xl" />
      <h2 className="relative px-2 pb-2 font-semibold">Live chat</h2>
      <ul ref={list} className="relative min-h-0 flex-1 space-y-2 overflow-y-auto px-1 text-sm" aria-live="polite">
        {chat.length === 0 && <li className="pt-10 text-center text-white/60">Say what you think of the song.</li>}
        {chat.map((c) => {
          const mine = c.from === meId;
          return (
            <li key={c.key} className={`flex ${mine ? "justify-end" : ""}`}>
              <div className={`max-w-[85%] break-words rounded-3xl px-3.5 py-2 ${glass} ${mine ? "rounded-br-md !bg-emerald-400/30" : "rounded-bl-md"}`}>
                {!mine && <p className="text-xs font-semibold text-sky-200">{nameOf(c.from)}</p>}
                {c.text}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="relative flex gap-1.5 py-2">
        {["🔥", "❤️", "👏", "🎶", "😮"].map((r) => <button key={r} type="button" onClick={() => onSend(r)} className={`rounded-full px-3 py-1 transition active:scale-90 ${glass}`}>{r}</button>)}
      </div>
      <form className={`relative flex items-center gap-1 rounded-full py-1 pl-4 pr-1 ${glass}`} onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { onSend(draft); setDraft(""); } }}>
        <input value={draft} maxLength={200} onChange={(e) => setDraft(e.target.value)} aria-label="Message" placeholder="Message" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-white/50" />
        <button type="submit" aria-label="Send" className="grid size-9 place-items-center rounded-full bg-emerald-400 text-black"><SendHorizontal className="size-4" /></button>
      </form>
    </section>
  );
}
