import { useCallback, useEffect, useRef, useState } from "react";
import { Track, type Room } from "livekit-client";

import type { VoiceConnection } from "@/hooks/useLiveKitRoom";

export type TalkState = "idle" | "requesting" | "live";

export type TalkNotice =
  | { kind: "mic-denied" }
  | { kind: "error"; message: string }
  | { kind: "stopped"; message: string };

type StopReason = "manual" | "hidden" | "connection" | "mic";

const STOP_MESSAGES: Record<Exclude<StopReason, "manual">, string> = {
  hidden: "Mic turned off because the tab was in the background.",
  connection: "Mic turned off because the connection dropped.",
  mic: "Mic turned off because microphone access was lost.",
};

const TAP_DEBOUNCE_MS = 300;
const HIDDEN_STOP_MS = 5000;

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}

function isPermissionError(e: unknown) {
  const name = (e as { name?: string })?.name ?? "";
  const msg = String((e as { message?: string })?.message ?? "").toLowerCase();
  return (
    name === "NotAllowedError" ||
    name === "SecurityError" ||
    msg.includes("permission") ||
    msg.includes("not allowed")
  );
}

type Options = {
  room: Room | null;
  connection: VoiceConnection;
  /** false while "listen only" is on */
  enabled: boolean;
};

/**
 * Open-conversation mic toggle. Tap to open your mic, tap again to close it.
 * Anyone in the room can have their mic open at the same time: there is no turn-taking and
 * no time limit. Safety stops still close the mic if you background the tab, leave, lose the
 * connection, or lose mic permission, so it is never left open by accident.
 */
export function useTalkToggle({ room, connection, enabled }: Options) {
  const [state, setState] = useState<TalkState>("idle");
  const [notice, setNotice] = useState<TalkNotice | null>(null);

  const stateRef = useRef<TalkState>("idle");
  const connectionRef = useRef(connection);
  const lastTapRef = useRef(0);
  const cancelRef = useRef(false);

  useEffect(() => {
    connectionRef.current = connection;
  }, [connection]);

  const setTalk = useCallback((s: TalkState) => {
    stateRef.current = s;
    setState(s);
  }, []);

  const closeMic = useCallback(async () => {
    try {
      await room?.localParticipant.setMicrophoneEnabled(false);
    } catch {
      /* room may already be gone */
    }
  }, [room]);

  const stop = useCallback(
    async (reason: StopReason = "manual") => {
      const cur = stateRef.current;
      if (cur === "idle") return;
      if (cur === "requesting") {
        cancelRef.current = true; // the in-flight mic request cleans up after itself
        return;
      }
      setTalk("idle");
      if (reason !== "manual") setNotice({ kind: "stopped", message: STOP_MESSAGES[reason] });
      vibrate([30, 40, 30]);
      await closeMic();
    },
    [closeMic, setTalk],
  );

  const toggle = useCallback(async () => {
    if (!enabled) return;
    const t = Date.now();
    if (t - lastTapRef.current < TAP_DEBOUNCE_MS) return; // ignore accidental double-taps
    lastTapRef.current = t;

    if (stateRef.current === "live") {
      void stop("manual");
      return;
    }
    if (stateRef.current === "requesting") return;
    if (!room || connectionRef.current !== "connected") {
      setNotice({ kind: "error", message: "Not connected yet. Wait for the connection." });
      return;
    }

    setNotice(null);
    cancelRef.current = false;
    setTalk("requesting");

    try {
      await room.localParticipant.setMicrophoneEnabled(true);
    } catch (e) {
      setTalk("idle");
      setNotice(
        isPermissionError(e)
          ? { kind: "mic-denied" }
          : { kind: "error", message: "Couldn't open the microphone." },
      );
      return;
    }

    if (cancelRef.current || connectionRef.current !== "connected") {
      setTalk("idle");
      await closeMic();
      return;
    }
    setTalk("live");
    vibrate(40);
  }, [enabled, room, closeMic, stop, setTalk]);

  // tab hidden for more than 5 seconds
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (stateRef.current !== "idle")
          timer = setTimeout(() => void stop("hidden"), HIDDEN_STOP_MS);
      } else if (timer) {
        clearTimeout(timer);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (timer) clearTimeout(timer);
    };
  }, [stop]);

  // closing the tab
  useEffect(() => {
    const onPageHide = () => {
      if (stateRef.current === "idle") return;
      void room?.localParticipant.setMicrophoneEnabled(false).catch(() => {});
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [room]);

  // leaving the room / unmounting
  useEffect(
    () => () => {
      if (stateRef.current === "idle") return;
      stateRef.current = "idle";
      void room?.localParticipant.setMicrophoneEnabled(false).catch(() => {});
    },
    [room],
  );

  // connection dropped or reconnecting
  useEffect(() => {
    if (connection !== "connected" && stateRef.current !== "idle") void stop("connection");
  }, [connection, stop]);

  // mic permission revoked or the device vanished
  useEffect(() => {
    if (state !== "live" || !room) return;
    let cancelled = false;
    const track = room.localParticipant.getTrackPublication(Track.Source.Microphone)?.track;
    const mst = track?.mediaStreamTrack;
    const onEnded = () => void stop("mic");
    mst?.addEventListener("ended", onEnded);

    let status: PermissionStatus | undefined;
    const onChange = () => {
      if (status?.state === "denied") void stop("mic");
    };
    navigator.permissions
      ?.query({ name: "microphone" as PermissionName })
      .then((s) => {
        if (cancelled) return;
        status = s;
        s.addEventListener("change", onChange);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      mst?.removeEventListener("ended", onEnded);
      status?.removeEventListener("change", onChange);
    };
  }, [state, room, stop]);

  // switching to listen-only closes your mic
  useEffect(() => {
    if (!enabled && stateRef.current !== "idle") void stop("manual");
  }, [enabled, stop]);

  // Spacebar toggles (single press; key-repeat ignored). Ignored while typing or when a
  // control is focused: a focused button already handles Space natively.
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest('input,textarea,select,button,a,[contenteditable="true"],[role="slider"]'))
        return;
      e.preventDefault();
      void toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, toggle]);

  const clearNotice = useCallback(() => setNotice(null), []);

  return { state, notice, clearNotice, toggle, stop };
}
