import { useState } from "react";

import { useLiveKitRoom } from "@/hooks/useLiveKitRoom";
import { useTalkToggle } from "@/hooks/useTalkToggle";

/** Everything voice for one channel room: LiveKit connection + open-conversation mic toggle. */
export function useVoiceChannel({
  channelId,
  userId,
  enabled,
}: {
  channelId: string | null;
  userId: string | null;
  enabled: boolean;
}) {
  const [listenOnly, setListenOnly] = useState(false);
  const [volume, setVolume] = useState(0.7);

  const lk = useLiveKitRoom({ channelId, enabled });

  const talk = useTalkToggle({
    room: lk.room,
    connection: lk.connection,
    enabled: !listenOnly,
  });

  return { ...lk, talk, selfId: userId, listenOnly, setListenOnly, volume, setVolume };
}

export type VoiceChannel = ReturnType<typeof useVoiceChannel>;
