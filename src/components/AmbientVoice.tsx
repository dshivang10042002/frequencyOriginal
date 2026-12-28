import { Room, RoomEvent } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export function AmbientVoice({ world, blocked }: { world: string; blocked: string[] }) {
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"off" | "joining" | "on">("off");
  const [mic, setMic] = useState(false);

  useEffect(() => () => void room.current?.disconnect(), []);
  useEffect(() => {
    audio.current?.querySelectorAll("audio").forEach((el) => (el.muted = blocked.includes(el.dataset['user'] ?? "")));
  }, [blocked]);

  async function join() {
    setState("joining");
    try {
      const { data, error } = await supabase.functions.invoke("ambient-token", { body: { room: world } });
      if (error) throw error;
      const r = new Room();
      room.current = r;
      r.on(RoomEvent.TrackSubscribed, (track, _pub, who) => {
        const el = track.attach();
        el.dataset['user'] = who.identity;
        el.muted = blocked.includes(who.identity);
        audio.current?.appendChild(el);
      })
        .on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((el) => el.remove()))
        .on(RoomEvent.Disconnected, () => { setState("off"); setMic(false); });
      await r.connect(data.url, data.token);
      await r.startAudio();
      setState("on");
    } catch {
      setState("off");
      toast.error("Could not join voice");
    }
  }

  async function toggleMic() {
    try {
      await room.current?.localParticipant.setMicrophoneEnabled(!mic);
      setMic(!mic);
    } catch {
      toast.error("Allow microphone access to talk");
    }
  }

  const button = "rounded-full border bg-card px-4 py-2 text-sm";
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <div ref={audio} />
      {state !== "on" ? (
        <button type="button" className={button} disabled={state === "joining"} onClick={() => void join()}>
          {state === "joining" ? "Joining…" : "🎧 Listen to voice"}
        </button>
      ) : (
        <>
          <button type="button" className={button} aria-pressed={mic} onClick={() => void toggleMic()}>
            {mic ? "🎙️ Mic is ON, tap to mute" : "🔇 Mic off, tap to talk"}
          </button>
          <button type="button" className={button} onClick={() => void room.current?.disconnect()}>Leave voice</button>
        </>
      )}
    </div>
  );
}
