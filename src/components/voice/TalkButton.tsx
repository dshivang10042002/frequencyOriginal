import { Loader2, Mic, MicOff } from "lucide-react";

import type { TalkState } from "@/hooks/useTalkToggle";
import { cn } from "@/lib/utils";

export function TalkButton({
  state,
  disabled,
  onToggle,
}: {
  state: TalkState;
  disabled: boolean;
  onToggle: () => void;
}) {
  const live = state === "live";
  const requesting = state === "requesting";

  return (
    <div className="relative mx-auto grid size-52 place-items-center">
      {live && (
        <span
          className="absolute inset-3 animate-ping rounded-full bg-red-500/30"
          aria-hidden="true"
        />
      )}

      <button
        type="button"
        onClick={onToggle}
        disabled={disabled || requesting}
        aria-pressed={live}
        aria-label={live ? "Tap to mute your mic" : "Tap to talk"}
        className={cn(
          "relative z-10 flex size-40 flex-col items-center justify-center gap-2 rounded-full",
          "text-sm font-medium tracking-wide shadow-xl transition-colors focus-visible:outline-none",
          "focus-visible:ring-4 focus-visible:ring-ring/50 disabled:cursor-not-allowed",
          live
            ? "bg-red-600 text-white hover:bg-red-600/90"
            : "bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50",
        )}
      >
        {requesting ? (
          <Loader2 className="size-8 animate-spin" />
        ) : live ? (
          <MicOff className="size-8" />
        ) : (
          <Mic className="size-8" />
        )}
        <span>{requesting ? "Opening mic…" : live ? "Tap to Mute" : "Tap to Talk"}</span>
        {live && (
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold tracking-[0.2em]">
            LIVE
          </span>
        )}
      </button>
    </div>
  );
}
