import { addNoiseFilter } from "@/lib/noise-filter";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { DisconnectReason, Room, RoomEvent, type Participant } from "livekit-client";

import { supabase } from "@/integrations/supabase/client";

export type VoiceConnection =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "denied" // not (or no longer) allowed in this channel
  | "replaced"; // same account joined from another tab/device

export type Speaker = { identity: string; name: string };

type TokenResponse = { token: string; url: string; ttl_seconds: number };

class DeniedError extends Error {}

async function fetchToken(channelId: string): Promise<TokenResponse> {
  const { data, error } = await supabase.functions.invoke<TokenResponse>("livekit-token", {
    body: { channel_id: channelId },
  });
  if (error) {
    if (
      error instanceof FunctionsHttpError &&
      (error.context.status === 401 || error.context.status === 403)
    ) {
      throw new DeniedError();
    }
    throw error;
  }
  if (!data?.token) throw new Error("No LiveKit token returned");
  return data;
}

const MAX_RETRIES = 5;

/**
 * Joins the channel's LiveKit room LISTEN-ONLY: the microphone is never enabled or published
 * here, and the camera is never touched. Everyone in the room can open their mic at the same
 * time (open conversation), so we also track who has a mic open and who is speaking right now.
 */
export function useLiveKitRoom({
  channelId,
  enabled,
}: {
  channelId: string | null;
  enabled: boolean;
}) {
  const [room, setRoom] = useState<Room | null>(null);
  const [connection, setConnection] = useState<VoiceConnection>("connecting");
  const [canPlayAudio, setCanPlayAudio] = useState(true);
  const [speakers, setSpeakers] = useState<ReadonlyArray<Speaker>>([]);
  const [liveMics, setLiveMics] = useState<ReadonlySet<string>>(new Set());
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const activeSpeakers = useMemo<ReadonlySet<string>>(
    () => new Set(speakers.map((s) => s.identity)),
    [speakers],
  );

  const roomRef = useRef<Room | null>(null);

  useEffect(() => {
    if (!enabled || !channelId) return;

    let disposed = false;
    let retries = 0;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const r = new Room({
      audioCaptureDefaults: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      // stopMicTrackOnMute: closing the mic must really release the device, so the browser's
      // "recording" indicator goes away instead of the track just going silent.
      publishDefaults: { dtx: true, stopMicTrackOnMute: true },
      stopLocalTrackOnUnpublish: true,
    });
    addNoiseFilter(r);
    roomRef.current = r;
    setRoom(r);
    setConnection("connecting");
    setError(null);

    // Token TTL is 10 min. LiveKit keeps a connected session alive on its own; refreshing here
    // (a) keeps a fresh token ready for reconnects and (b) re-checks membership, so a member
    // who gets banned mid-session is dropped on the next refresh.
    const scheduleRefresh = (ttlSeconds: number) => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(
        async () => {
          if (disposed) return;
          try {
            const t = await fetchToken(channelId);
            if (!disposed) scheduleRefresh(t.ttl_seconds);
          } catch (e) {
            if (disposed) return;
            if (e instanceof DeniedError) {
              setConnection("denied");
              void r.disconnect();
            } else {
              scheduleRefresh(30);
            }
          }
        },
        Math.max(10, ttlSeconds - 90) * 1000,
      );
    };

    const retry = () => {
      if (disposed) return;
      if (retries >= MAX_RETRIES) {
        setConnection("disconnected");
        return;
      }
      const delay = Math.min(1000 * 2 ** retries, 10_000);
      retries += 1;
      setConnection("reconnecting");
      retryTimer = setTimeout(() => void connect(), delay);
    };

    const connect = async () => {
      try {
        const t = await fetchToken(channelId); // always a fresh token, never a stale one
        if (disposed) return;
        scheduleRefresh(t.ttl_seconds);
        await r.connect(t.url, t.token);
      } catch (e) {
        if (disposed) return;
        if (e instanceof DeniedError) {
          setError("You don't have voice access to this channel.");
          setConnection("denied");
        } else {
          setError(
            "Can't reach the voice service. Check that the livekit-token function is deployed (with JWT verification off) and the LiveKit secrets are set.",
          );
          retry();
        }
      }
    };

    // Who currently has an open (unmuted) mic, including me.
    const refreshMics = () => {
      if (disposed) return;
      const ids = new Set<string>();
      const check = (p: Participant) => {
        if (p.isMicrophoneEnabled) ids.add(p.identity);
      };
      check(r.localParticipant);
      r.remoteParticipants.forEach(check);
      setLiveMics(ids);
    };

    r.on(RoomEvent.Connected, () => {
      retries = 0;
      setError(null);
      setConnection("connected");
      setCanPlayAudio(r.canPlaybackAudio);
      refreshMics();
    });
    r.on(RoomEvent.Reconnecting, () => setConnection("reconnecting"));
    r.on(RoomEvent.Reconnected, () => {
      setConnection("connected");
      refreshMics();
    });
    r.on(RoomEvent.Disconnected, (reason?: DisconnectReason) => {
      setSpeakers([]);
      setLiveMics(new Set());
      if (disposed || reason === DisconnectReason.CLIENT_INITIATED) return;
      if (reason === DisconnectReason.DUPLICATE_IDENTITY) {
        setConnection("replaced"); // don't fight the other tab for the seat
        return;
      }
      if (
        reason === DisconnectReason.PARTICIPANT_REMOVED ||
        reason === DisconnectReason.ROOM_DELETED
      ) {
        setConnection("denied");
        return;
      }
      retry();
    });
    r.on(RoomEvent.ActiveSpeakersChanged, (list) =>
      setSpeakers(list.map((s) => ({ identity: s.identity, name: s.name || "Someone" }))),
    );
    r.on(RoomEvent.AudioPlaybackStatusChanged, () => setCanPlayAudio(r.canPlaybackAudio));
    for (const ev of [
      RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted,
      RoomEvent.TrackPublished,
      RoomEvent.TrackUnpublished,
      RoomEvent.LocalTrackPublished,
      RoomEvent.LocalTrackUnpublished,
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
    ] as const) {
      r.on(ev, refreshMics);
    }

    const onPageHide = () => void r.disconnect();
    window.addEventListener("pagehide", onPageHide);

    void connect();

    return () => {
      disposed = true;
      if (refreshTimer) clearTimeout(refreshTimer);
      if (retryTimer) clearTimeout(retryTimer);
      window.removeEventListener("pagehide", onPageHide);
      r.removeAllListeners();
      void r.disconnect(true); // no orphaned connections, mic released
      roomRef.current = null;
      setRoom(null);
      setSpeakers([]);
      setLiveMics(new Set());
    };
  }, [enabled, channelId, attempt]);

  const startAudio = useCallback(async () => {
    if (!room) return;
    try {
      await room.startAudio();
    } finally {
      setCanPlayAudio(room.canPlaybackAudio);
    }
  }, [room]);

  const reconnect = useCallback(() => setAttempt((a) => a + 1), []);

  return {
    room,
    connection,
    error,
    canPlayAudio,
    speakers,
    activeSpeakers,
    liveMics,
    startAudio,
    reconnect,
  };
}
