import { addNoiseGate } from "@/lib/noise-gate";
import { DeviceDj } from "@/components/ambient/DeviceDj";
import { DisconnectReason, Room, RoomEvent } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export function AmbientVoice({ world, blocked, dj }: { world: string; blocked: string[]; dj?: boolean }) {
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"off" | "joining" | "on">("off");
  const [mic, setMic] = useState(false);
  const queue = useRef(Promise.resolve());
  const [volume, setVolume] = useState(0.7); // below full to limit speaker spill
  const [muted, setMuted] = useState(false); // browser blocked playback
  const [info, setInfo] = useState({ others: 0, speaking: [] as string[] });

  useEffect(() => () => void room.current?.disconnect(), []);
  useEffect(() => {
    audio.current?.querySelectorAll("audio").forEach((el) => (el.muted = blocked.includes(el.dataset['user'] ?? "")));
  }, [blocked]);

  useEffect(() => {
    audio.current?.querySelectorAll("audio").forEach((el) => (el.volume = volume));
  }, [volume]);

  async function join() {
    setState("joining");
    try {
      const { data, error } = await supabase.functions.invoke("ambient-token", { body: { room: world } });
      if (error) throw error;
      const r = new Room({ audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
        publishDefaults: { dtx: true, stopMicTrackOnMute: true } });
      addNoiseGate(r);
      room.current = r;
      r.on(RoomEvent.TrackSubscribed, (track, _pub, who) => {
        const el = track.attach();
        el.dataset['user'] = who.identity;
        el.muted = blocked.includes(who.identity);
        el.volume = volume;
        audio.current?.appendChild(el);
      })
        .on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((el) => el.remove()))
        .on(RoomEvent.AudioPlaybackStatusChanged, () => setMuted(!r.canPlaybackAudio))
        .on(RoomEvent.ParticipantConnected, () => setInfo((v) => ({ ...v, others: r.remoteParticipants.size })))
        .on(RoomEvent.ParticipantDisconnected, () => setInfo((v) => ({ ...v, others: r.remoteParticipants.size })))
        .on(RoomEvent.ActiveSpeakersChanged, (list) =>
          setInfo((v) => ({ ...v, speaking: list.map((p) => (p.isLocal ? "You" : p.name || "Someone")) })))
        .on(RoomEvent.Disconnected, (reason) => {
          setState("off");
          setMic(false);
          if (reason === DisconnectReason.DUPLICATE_IDENTITY)
            toast.error("This account joined voice on another device or tab");
        });
      await r.connect(data.url, data.token);
      setState("on");
      setInfo({ others: r.remoteParticipants.size, speaking: [] });
      // may be refused without a fresh tap: the button below covers that
      await r.startAudio().catch(() => undefined);
      setMuted(!r.canPlaybackAudio);
    } catch {
      setState("off");
      toast.error("Could not join voice");
    }
  }

  // queued, so a quick release can never be overtaken by a slow mic start
  function setLive(on: boolean) {
    queue.current = queue.current.then(async () => {
      try {
        await room.current?.localParticipant.setMicrophoneEnabled(on);
        setMic(on);
      } catch {
        toast.error("Allow microphone access to talk");
      }
    });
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
          <button type="button" className={button} aria-pressed={mic} onClick={() => setLive(!mic)}>
            {mic ? "🎙️ Mic is ON, tap to mute" : "🔇 Mic off, tap to talk"}
          </button>
          <label className="flex items-center gap-2 text-sm">
            Volume
            <input type="range" min={0} max={1} step={0.05} value={volume} className="accent-primary"
              onChange={(e) => setVolume(Number(e.target.value))} />
          </label>
          <button type="button" className={button} onClick={() => void room.current?.disconnect()}>Leave voice</button>
          {muted && (
            <button type="button" className={`${button} border-primary font-semibold`}
              onClick={() => void room.current?.startAudio().then(() => setMuted(false))}>
              🔊 Tap to hear others
            </button>
          )}
          {dj && room.current && <DeviceDj room={room.current} />}
          <p className="w-full text-center text-xs text-muted-foreground" aria-live="polite">
            {info.others === 0
              ? "Only you are in voice. Others must tap “Listen to voice” to hear you."
              : `${info.others} other${info.others === 1 ? "" : "s"} in voice${info.speaking.length ? ` · speaking: ${info.speaking.join(", ")}` : ""}`}
          </p>
        </>
      )}
    </div>
  );
}
