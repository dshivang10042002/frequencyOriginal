import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Channel } from "@/lib/channels";

const BEAT_MS = 30_000;
const noop = () => {};

/**
 * While a channel room is open, tell the server you're in it. That is what puts a public channel
 * "on air" (landing page, live counts) and keeps its frequency reserved. Closing the room, or
 * 75 seconds of silence (closed tab, lost connection), takes you out; when the last person is out
 * the channel goes off air and its frequency is released.
 */
export function useChannelHeartbeat({
  channelId,
  enabled,
}: {
  channelId: string;
  enabled: boolean;
}) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;

    const beat = async () => {
      if (disposed) return;
      const { data, error } = await supabase.rpc("touch_channel", { _cid: channelId });
      if (disposed) return;
      if (error) {
        // most likely the channel has closed (everyone had left): let the room and the lists notice
        void qc.invalidateQueries({ queryKey: ["channel", channelId] });
        void qc.invalidateQueries({ queryKey: ["my-channels"] });
        void qc.invalidateQueries({ queryKey: ["channels"] });
        return;
      }
      // If the channel had gone off air it just got a (possibly new) frequency: update the room header.
      qc.setQueryData<Channel | null>(["channel", channelId], (old) =>
        old && old.frequency_code !== data ? { ...old, frequency_code: data } : old,
      );
      void qc.invalidateQueries({ queryKey: ["landing-public-channels"] });
    };

    void beat();
    const timer = setInterval(() => void beat(), BEAT_MS);
    const onWake = () => {
      if (document.visibilityState === "visible") void beat();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("online", onWake);

    return () => {
      disposed = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("online", onWake);
      // Supabase query builders only run when awaited/then'd, so attach a handler.
      supabase
        .rpc("leave_channel_room", { _cid: channelId })
        .then(() => void qc.invalidateQueries({ queryKey: ["landing-public-channels"] }), noop);
    };
  }, [channelId, enabled, qc]);
}
