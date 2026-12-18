import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { freshPlainChannel } from "@/lib/presence";

export type DuoMode = "voice" | "chat";

export type DuoPhase = "idle" | "searching" | "matched" | "expired" | "no-tags" | "error";

type DuoResponse = {
  status: "matched" | "queued" | "idle" | "cancelled" | "no_tags";
  channel_id: string | null;
  queued_at: string | null;
  shared_tags: string[];
};

/** After this long without a match the UI says "still searching...". */
export const STILL_SEARCHING_AFTER_S = 20;
const POLL_MS = 3000;

/**
 * Find-a-Duo flow: `join` queues me and tries to pair instantly. If nobody is waiting I stay
 * queued and learn about a match two ways: a Realtime update on my own queue row, plus a 3s
 * poll as a safety net. The server hands a match over exactly once, so routing is idempotent.
 */
export function useDuoMatch({
  userId,
  onMatched,
}: {
  userId: string | null;
  onMatched: (channelId: string) => void;
}) {
  const [phase, setPhaseState] = useState<DuoPhase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const phaseRef = useRef<DuoPhase>("idle");
  const startedAtRef = useRef(0);
  const routedRef = useRef(false);
  const inFlightRef = useRef(false);
  const tokenRef = useRef<string | null>(null);
  const onMatchedRef = useRef(onMatched);
  useEffect(() => {
    onMatchedRef.current = onMatched;
  });

  const setPhase = useCallback((p: DuoPhase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  // cached so the tab-close cancel can be sent synchronously
  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (mounted) tokenRef.current = data.session?.access_token ?? null;
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      tokenRef.current = s?.access_token ?? null;
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const call = useCallback(async (action: "join" | "poll" | "cancel", mode?: DuoMode) => {
    const { data, error: err } = await supabase.functions.invoke<DuoResponse>("duo-match", {
      body: mode ? { action, mode } : { action },
    });
    if (err) throw err;
    return data as DuoResponse;
  }, []);

  const handle = useCallback(
    (res: DuoResponse) => {
      if (res.status === "matched" && res.channel_id) {
        if (routedRef.current) return;
        routedRef.current = true;
        setPhase("matched");
        onMatchedRef.current(res.channel_id);
      } else if (res.status === "queued") {
        if (phaseRef.current !== "searching") setPhase("searching");
      } else if (res.status === "no_tags") {
        setPhase("no-tags");
      } else if (res.status === "cancelled") {
        setPhase("idle");
      } else if (res.status === "idle" && phaseRef.current === "searching") {
        setPhase("expired"); // our queue entry timed out server-side
      }
    },
    [setPhase],
  );

  const poll = useCallback(async () => {
    if (inFlightRef.current || phaseRef.current !== "searching") return;
    inFlightRef.current = true;
    try {
      handle(await call("poll"));
    } catch {
      /* transient: the next tick retries */
    } finally {
      inFlightRef.current = false;
    }
  }, [call, handle]);

  const start = useCallback(
    async (mode: DuoMode = "voice") => {
      if (phaseRef.current === "searching" || phaseRef.current === "matched") return;
      routedRef.current = false;
      setError(null);
      setElapsed(0);
      startedAtRef.current = Date.now();
      setPhase("searching");
      try {
        handle(await call("join", mode));
      } catch {
        setPhase("error");
        setError("Couldn't start matching. Check your connection and try again.");
      }
    },
    [call, handle, setPhase],
  );

  const cancel = useCallback(async () => {
    if (phaseRef.current !== "searching") return;
    try {
      handle(await call("cancel")); // 'matched' here means the match landed first: we route into it
    } catch {
      setPhase("idle");
    }
  }, [call, handle, setPhase]);

  const reset = useCallback(() => {
    setError(null);
    setPhase("idle");
  }, [setPhase]);

  // while searching: tick the timer, poll, and listen for my queue row being matched
  useEffect(() => {
    if (phase !== "searching" || !userId) return;
    let disposed = false;
    let ch: RealtimeChannel | null = null;

    const tick = setInterval(
      () => setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000)),
      1000,
    );
    const pollTimer = setInterval(() => void poll(), POLL_MS);

    void (async () => {
      const c = await freshPlainChannel(`duo:${userId}`);
      if (disposed) {
        void supabase.removeChannel(c);
        return;
      }
      ch = c;
      c.on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "duo_queue", filter: `user_id=eq.${userId}` },
        () => void poll(),
      ).subscribe();
    })();

    return () => {
      disposed = true;
      clearInterval(tick);
      clearInterval(pollTimer);
      if (ch) void supabase.removeChannel(ch);
    };
  }, [phase, userId, poll]);

  // leaving the page while searching leaves the queue (no ghost entries)
  useEffect(() => {
    const onPageHide = () => {
      const token = tokenRef.current;
      if (phaseRef.current !== "searching" || !token) return;
      try {
        void fetch(`${import.meta.env["VITE_SUPABASE_URL"]}/functions/v1/duo-match`, {
          method: "POST",
          keepalive: true,
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: JSON.stringify({ action: "cancel", access_token: token }),
        });
      } catch {
        /* the 5 minute server-side expiry is the backstop */
      }
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      if (phaseRef.current === "searching") void call("cancel").catch(() => {});
    };
  }, [call]);

  return {
    phase,
    elapsed,
    stillSearching: phase === "searching" && elapsed >= STILL_SEARCHING_AFTER_S,
    error,
    start,
    cancel,
    reset,
  };
}
