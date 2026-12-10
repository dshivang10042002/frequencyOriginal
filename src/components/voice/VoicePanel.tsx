import { RoomAudioRenderer, RoomContext } from "@livekit/components-react";
import { Headphones, Loader2, MicOff, Volume2, VolumeX, WifiOff } from "lucide-react";

import { TalkButton } from "@/components/voice/TalkButton";
import { Waveform } from "@/components/voice/Waveform";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { VoiceChannel } from "@/hooks/useVoiceChannel";
import { cn } from "@/lib/utils";

const CONNECTION_LABEL = {
  connecting: "Connecting…",
  connected: "Voice connected",
  reconnecting: "Reconnecting…",
  disconnected: "Disconnected",
  denied: "Voice access removed",
  replaced: "Open in another tab",
} as const;

export function VoicePanel({ voice }: { voice: VoiceChannel }) {
  const {
    room,
    connection,
    error,
    canPlayAudio,
    startAudio,
    reconnect,
    selfId,
    talk,
    listenOnly,
    setListenOnly,
    volume,
    setVolume,
    speakers,
    liveMics,
  } = voice;

  const connected = connection === "connected";
  const iAmLive = talk.state === "live";
  const names = speakers.map((s) => (s.identity === selfId ? "You" : s.name));
  const talkingLabel =
    names.length === 0
      ? ""
      : names.length === 1
        ? `${names[0]} ${names[0] === "You" ? "are" : "is"} talking…`
        : names.length === 2
          ? `${names[0]} and ${names[1]} are talking…`
          : `${names[0]}, ${names[1]} and ${names.length - 2} more are talking…`;

  return (
    <RoomContext.Provider value={room ?? undefined}>
      {room && <RoomAudioRenderer volume={volume} />}

      {/* Persistent while the mic is open: you can never forget it is on. */}
      {iAmLive && (
        <div
          role="status"
          className="fixed left-1/2 top-3 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-red-600 py-2 pl-4 pr-2 text-sm text-white shadow-lg"
        >
          <span className="size-2 animate-pulse rounded-full bg-white" />
          Your mic is live
          <Button
            size="sm"
            variant="secondary"
            className="h-7 rounded-full px-3"
            onClick={() => void talk.stop("manual")}
          >
            <MicOff className="mr-1 size-3.5" /> Mute
          </Button>
        </div>
      )}

      <div className="card-premium mt-10 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="eyebrow">Voice</p>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs",
                connected
                  ? "border-emerald-500/40 text-emerald-500"
                  : connection === "reconnecting" || connection === "connecting"
                    ? "border-amber-500/40 text-amber-500"
                    : "border-red-500/40 text-red-500",
              )}
            >
              {connection === "connecting" || connection === "reconnecting" ? (
                <Loader2 className="size-3 animate-spin" />
              ) : connected ? (
                <span className="size-1.5 rounded-full bg-emerald-500" />
              ) : (
                <WifiOff className="size-3" />
              )}
              {CONNECTION_LABEL[connection]}
            </span>
            {connection === "disconnected" && (
              <Button size="sm" variant="quiet" onClick={reconnect}>
                Reconnect
              </Button>
            )}
          </div>
        </div>

        {error && connection !== "connected" && (
          <p className="mt-3 text-sm text-red-500">{error}</p>
        )}

        {connection === "replaced" && (
          <p className="mt-3 text-sm text-muted-foreground">
            You joined this channel from another tab or device, which took over voice.
          </p>
        )}

        {connected && !canPlayAudio && (
          <Button variant="hero" className="mt-4 w-full" onClick={() => void startAudio()}>
            <Volume2 className="mr-2 size-4" /> Tap to enable audio
          </Button>
        )}

        {/* who is talking right now: anyone can talk at the same time */}
        <div
          className="mt-6 flex min-h-12 items-center justify-center gap-3 text-center"
          aria-live="polite"
        >
          {speakers.length > 0 ? (
            <>
              <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-semibold tracking-[0.2em] text-white">
                ON AIR
              </span>
              <Waveform active className="text-red-500" />
              <span className="text-sm">{talkingLabel}</span>
            </>
          ) : liveMics.size > 0 ? (
            <span className="text-sm text-muted-foreground">
              {liveMics.size} {liveMics.size === 1 ? "mic is" : "mics are"} open. Jump in anytime.
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">
              The channel is quiet. Tap to start talking.
            </span>
          )}
        </div>

        {!listenOnly ? (
          <div className="mt-4">
            <TalkButton
              state={talk.state}
              disabled={!connected}
              onToggle={() => void talk.toggle()}
            />
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Press <kbd className="rounded border px-1">Space</kbd> to toggle · everyone can talk
              at once
            </p>
          </div>
        ) : (
          <p className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Headphones className="size-4" /> Listen-only mode
          </p>
        )}

        {/* notices */}
        <div className="mt-4 min-h-6 text-center text-sm" aria-live="polite">
          {talk.notice?.kind === "mic-denied" && (
            <div className="flex flex-col items-center gap-2">
              <p className="text-red-500">
                Microphone blocked. Allow mic access for this site in your browser, then retry.
              </p>
              <Button size="sm" variant="quiet" onClick={() => void talk.toggle()}>
                Retry
              </Button>
            </div>
          )}
          {talk.notice?.kind === "error" && <p className="text-red-500">{talk.notice.message}</p>}
          {talk.notice?.kind === "stopped" && (
            <p className="text-muted-foreground">{talk.notice.message}</p>
          )}
        </div>

        {/* controls */}
        <div className="mt-6 flex flex-col gap-4 border-t border-border/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={listenOnly} onCheckedChange={setListenOnly} />
            Listen only
          </label>
          <label className="flex items-center gap-3 text-sm">
            {volume === 0 ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Master volume"
              className="w-40 accent-primary"
            />
          </label>
        </div>
      </div>
    </RoomContext.Provider>
  );
}
