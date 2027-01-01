import { useEffect, useRef, useState } from "react";

export type Sync = { from: string; item: string; ref: string; playing: boolean; position: number; at: number };
type Player = {
  loadVideoById: (id: string, start?: number) => void; playVideo: () => void; pauseVideo: () => void; seekTo: (s: number, ahead: boolean) => void;
  getCurrentTime: () => number; getPlayerState: () => number; destroy: () => void;
};
type YT = { Player: new (el: HTMLElement, o: object) => Player };
const win = () => window as unknown as { YT?: YT; onYouTubeIframeAPIReady?: () => void };

let api: Promise<YT> | undefined;
const loadApi = () =>
  (api ??= new Promise<YT>((resolve) => {
    if (win().YT?.Player) return resolve(win().YT!);
    win().onYouTubeIframeAPIReady = () => resolve(win().YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  }));

export function YouTubeSync({ videoId, isDj, sync, onReport, onEnded }: {
  videoId: string; isDj: boolean; sync: Sync | null;
  onReport: (playing: boolean, position: number) => void; onEnded: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<Player | null>(null);
  const [ready, setReady] = useState(false);
  const loaded = useRef(videoId);
  const latest = useRef({ isDj, onReport, onEnded, following: !!sync });
  latest.current = { isDj, onReport, onEnded, following: !!sync };

  useEffect(() => {
    let gone = false;
    const el = document.createElement("div");
    host.current?.appendChild(el);
    void loadApi().then((yt) => {
      if (gone) return;
      player.current = new yt.Player(el, {
        width: "100%", height: "100%", videoId: loaded.current, playerVars: { playsinline: 1, rel: 0 },
        events: {
          onReady: () => setReady(true),
          onStateChange: (e: { data: number }) => {
            const p = player.current;
            if (!p) return;
            // listening alone or as DJ: play the next song; followers wait for the DJ
            if (e.data === 0) { if (latest.current.isDj || !latest.current.following) latest.current.onEnded(); }
            else if (!latest.current.isDj) return;
            else if (e.data === 1 || e.data === 2) latest.current.onReport(e.data === 1, p.getCurrentTime());
          },
        },
      });
    });
    return () => { gone = true; player.current?.destroy(); player.current = null; el.remove(); };
  }, []);

  useEffect(() => {
    if (!ready || loaded.current === videoId) return;
    loaded.current = videoId;
    player.current?.loadVideoById(videoId);
  }, [ready, videoId]);

  // the DJ reports regularly so late joiners catch up
  useEffect(() => {
    if (!ready || !isDj) return;
    const t = setInterval(() => {
      const p = player.current;
      if (p) latest.current.onReport(p.getPlayerState() === 1, p.getCurrentTime());
    }, 3000);
    return () => clearInterval(t);
  }, [ready, isDj]);

  useEffect(() => {
    const p = player.current;
    if (!ready || !p || isDj || !sync || sync.ref !== loaded.current) return;
    const target = sync.position + (sync.playing ? (Date.now() - sync.at) / 1000 : 0);
    if (Math.abs(p.getCurrentTime() - target) > 2) p.seekTo(target, true);
    if (sync.playing && p.getPlayerState() !== 1) p.playVideo();
    if (!sync.playing && p.getPlayerState() === 1) p.pauseVideo();
  }, [ready, isDj, sync, videoId]);

  return <div ref={host} className="aspect-video w-full overflow-hidden rounded-2xl [&>*]:size-full" />;
}
