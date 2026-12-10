import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { freshChannel } from "@/lib/presence";

export type PresenceStatus = "online" | "idle";

export type PresentMember = {
  userId: string;
  name: string;
  avatarPath: string | null;
  status: PresenceStatus;
  joinedAt: number;
};

type RoomMeta = {
  user_id: string;
  name: string;
  avatar_path: string | null;
  status: PresenceStatus;
  joined_at: number;
};

type LobbyMeta = { user_id: string; channel_id: string };

/** No input / hidden tab for this long => "in channel but idle". */
const IDLE_AFTER_MS = 60_000;
const IDLE_CHECK_MS = 10_000;

type Options = {
  channelId: string | null;
  isPrivate: boolean;
  userId: string | null;
  name: string;
  avatarPath: string | null;
  /** Only true once we know the user is a (non-banned) member. */
  enabled: boolean;
};

export function useChannelPresence({
  channelId,
  isPrivate,
  userId,
  name,
  avatarPath,
  enabled,
}: Options) {
  const [members, setMembers] = useState<PresentMember[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!enabled || !channelId || !userId) return;

    let disposed = false;
    let roomReady = false;
    let lobbyReady = false;
    let room: RealtimeChannel | null = null;
    let lobby: RealtimeChannel | null = null;
    let idleTimer: ReturnType<typeof setInterval> | null = null;

    const joinedAt = Date.now();
    let lastActivity = Date.now();
    let status: PresenceStatus = "online";

    const computeStatus = (): PresenceStatus =>
      document.visibilityState === "visible" && Date.now() - lastActivity < IDLE_AFTER_MS
        ? "online"
        : "idle";

    const roomPayload = (): RoomMeta => ({
      user_id: userId,
      name,
      avatar_path: avatarPath,
      status,
      joined_at: joinedAt,
    });

    const trackRoom = async () => {
      if (room && roomReady) await room.track(roomPayload());
    };
    const trackLobby = async () => {
      if (lobby && lobbyReady) {
        const meta: LobbyMeta = { user_id: userId, channel_id: channelId };
        await lobby.track(meta);
      }
    };

    const refreshStatus = () => {
      const next = computeStatus();
      if (next === status) return;
      status = next;
      void trackRoom();
    };

    const rebuild = () => {
      if (disposed || !room) return;
      const state = room.presenceState<RoomMeta>();
      const list: PresentMember[] = [];
      for (const [key, metas] of Object.entries(state)) {
        // The same user in two tabs has two metas under one key: online if any tab is active.
        const first = [...metas].sort((a, b) => a.joined_at - b.joined_at)[0];
        if (!first) continue;
        list.push({
          userId: first.user_id ?? key,
          name: first.name || "Member",
          avatarPath: first.avatar_path ?? null,
          status: metas.some((m) => m.status === "online") ? "online" : "idle",
          joinedAt: first.joined_at,
        });
      }
      list.sort((a, b) =>
        a.status === b.status ? a.joinedAt - b.joinedAt : a.status === "online" ? -1 : 1,
      );
      setMembers(list);
    };

    // --- activity tracking -------------------------------------------------
    const markActive = () => {
      lastActivity = Date.now();
      if (status === "idle") refreshStatus();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") markActive();
      else refreshStatus();
    };
    // Tab closed / navigated away / mobile app backgrounded: drop presence right now.
    // (The server also removes us when the socket closes; this just makes it immediate.)
    const onPageHide = () => {
      void room?.untrack();
      void lobby?.untrack();
    };
    // Restored from bfcache: the page is back, so announce ourselves again.
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        lastActivity = Date.now();
        status = computeStatus();
        void trackRoom();
        void trackLobby();
      }
    };

    const activityEvents = [
      "pointerdown",
      "pointermove",
      "keydown",
      "touchstart",
      "wheel",
    ] as const;
    activityEvents.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    idleTimer = setInterval(refreshStatus, IDLE_CHECK_MS);

    // --- channels ----------------------------------------------------------
    const start = async () => {
      await supabase.realtime.setAuth();
      if (disposed) return;

      const r = await freshChannel(`room:${channelId}`, userId);
      if (disposed) {
        void supabase.removeChannel(r);
        return;
      }
      room = r;
      r.on("presence", { event: "sync" }, rebuild)
        .on("presence", { event: "join" }, rebuild)
        .on("presence", { event: "leave" }, rebuild)
        .subscribe(async (s) => {
          if (disposed) return;
          if (s === "SUBSCRIBED") {
            roomReady = true;
            setConnected(true);
            status = computeStatus();
            await trackRoom(); // also re-runs after an automatic reconnect
          } else if (s === "CLOSED" || s === "CHANNEL_ERROR" || s === "TIMED_OUT") {
            roomReady = false;
            setConnected(false);
          }
        });

      // Public channels also announce themselves in the lobby so Discover can show live counts.
      if (!isPrivate) {
        const l = await freshChannel("lobby", userId);
        if (disposed) {
          void supabase.removeChannel(l);
          return;
        }
        lobby = l;
        l.subscribe(async (s) => {
          if (disposed) return;
          if (s === "SUBSCRIBED") {
            lobbyReady = true;
            await trackLobby();
          } else if (s === "CLOSED" || s === "CHANNEL_ERROR" || s === "TIMED_OUT") {
            lobbyReady = false;
          }
        });
      }
    };

    void start();

    return () => {
      disposed = true;
      if (idleTimer) clearInterval(idleTimer);
      activityEvents.forEach((ev) => window.removeEventListener(ev, markActive));
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      // Explicit leave on route change / unmount. removeChannel unsubscribes, which also
      // makes the server broadcast a presence "leave" to everyone else.
      if (room) {
        void room.untrack();
        void supabase.removeChannel(room);
      }
      if (lobby) {
        void lobby.untrack();
        void supabase.removeChannel(lobby);
      }
      setMembers([]);
      setConnected(false);
    };
  }, [enabled, channelId, isPrivate, userId, name, avatarPath]);

  return { members, connected };
}
