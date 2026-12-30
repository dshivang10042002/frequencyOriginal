import { RoomEvent, Track, type LocalAudioTrack, type Room } from "livekit-client";

/** Adds LiveKit Cloud's Krisp noise filter to the mic whenever it is published. */
export function addNoiseFilter(room: Room) {
  room.on(RoomEvent.LocalTrackPublished, async (publication) => {
    const track = publication.track;
    if (publication.source !== Track.Source.Microphone || !track) return;
    try {
      const { KrispNoiseFilter, isKrispNoiseFilterSupported } = await import("@livekit/krisp-noise-filter");
      if (isKrispNoiseFilterSupported()) await (track as LocalAudioTrack).setProcessor(KrispNoiseFilter() as Parameters<LocalAudioTrack["setProcessor"]>[0]);
    } catch (e) {
      console.warn("Noise filter unavailable", e); // browser suppression still applies
    }
  });
}
