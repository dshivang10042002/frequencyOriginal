import { cn } from "@/lib/utils";

/** The signature equaliser strip used on channel cards. `active` animates it. */
export function ChannelWaveform({ active, bars = 26 }: { active: boolean; bars?: number }) {
  return (
    <div className="flex h-8 items-end gap-[3px]" aria-hidden="true">
      {Array.from({ length: bars }).map((_, i) => (
        <span
          key={i}
          className={cn(
            "w-[3px] rounded-full transition-all duration-300",
            active ? "bg-primary/70" : "bg-primary/20",
          )}
          style={{
            height: `${Math.round(16 + Math.abs(Math.sin(i * 0.8)) * 84)}%`,
            animation: active ? `pulse 0.9s ease-in-out ${i * 40}ms infinite alternate` : undefined,
          }}
        />
      ))}
    </div>
  );
}
