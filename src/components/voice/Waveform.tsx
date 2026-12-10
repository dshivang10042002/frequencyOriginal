import { cn } from "@/lib/utils";

/** Small animated bars. `active` = audio is actually flowing; otherwise bars rest low. */
export function Waveform({ active, className }: { active: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex h-4 items-center gap-0.5", className)} aria-hidden="true">
      {[0, 0.15, 0.3, 0.1, 0.25].map((delay, i) => (
        <span
          key={i}
          data-idle={!active}
          className="ptt-bar block h-full w-0.5 rounded-full bg-current"
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </span>
  );
}
