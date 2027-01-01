import { AudioPresets, Track, type Room } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/** Streams audio files from this device into the voice room. Nothing is uploaded. */
export function DeviceDj({ room }: { room: Room }) {
  const [files, setFiles] = useState<File[]>([]);
  const [index, setIndex] = useState(0);
  const [rights, setRights] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const graph = useRef<{ ctx: AudioContext; track: MediaStreamTrack } | null>(null);
  const file = files[index];

  useEffect(() => () => {
    const g = graph.current;
    if (g) { void room.localParticipant.unpublishTrack(g.track); void g.ctx.close(); graph.current = null; }
  }, [room]);

  useEffect(() => {
    const el = player.current;
    if (!el || !file) return;
    const url = URL.createObjectURL(file);
    el.src = url;
    void el.play().catch(() => undefined);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function share() {
    const el = player.current;
    if (!el || graph.current) return;
    const busy = [...room.remoteParticipants.values()].some((p) => p.getTrackPublication(Track.Source.ScreenShareAudio));
    if (busy) { el.pause(); return void toast.error("Someone else is already the DJ"); }
    try {
      const ctx = new AudioContext();
      const source = ctx.createMediaElementSource(el);
      const out = ctx.createMediaStreamDestination();
      source.connect(out);
      source.connect(ctx.destination);
      const track = out.stream.getAudioTracks()[0]!;
      graph.current = { ctx, track };
      await ctx.resume();
      await room.localParticipant.publishTrack(track, { source: Track.Source.ScreenShareAudio, name: "music", dtx: false, audioPreset: AudioPresets.musicHighQuality });
    } catch {
      toast.error("Couldn’t share audio. Device playback works only in private rooms.");
    }
  }

  return (
    <div className="w-full space-y-2 rounded-2xl border border-white/15 p-3 text-sm">
      <p className="font-medium">Play from this device</p>
      <label className="flex gap-2 text-xs"><input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} />I have the right to share these songs with this room</label>
      <input type="file" accept="audio/*" multiple disabled={!rights} className="w-full text-xs"
        onChange={(e) => { setFiles([...(e.target.files ?? [])]); setIndex(0); }} />
      <audio ref={player} controls hidden={!file} className="w-full" onPlay={() => void share()} onEnded={() => setIndex((i) => (i + 1) % files.length)} />
      {files.map((f, i) => (
        <button key={i} type="button" onClick={() => setIndex(i)} className={`block w-full truncate text-left text-xs ${i === index ? "text-emerald-300" : ""}`}>{f.name}</button>
      ))}
    </div>
  );
}
