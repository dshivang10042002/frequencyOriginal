/**
 * Abstract tuning-dial + waveform centerpiece. Pure SVG/CSS, no audio.
 */
export function FrequencyDial() {
  const bars = Array.from({ length: 44 });

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[26rem] select-none">
      {/* Pulse rings */}
      <div className="absolute inset-0 flex items-center justify-center">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="absolute size-48 rounded-full border border-primary/30 sm:size-56"
            style={{ animation: `pulse-ring 3.2s ${i * 1.05}s ease-out infinite` }}
          />
        ))}
      </div>

      <svg viewBox="0 0 400 400" className="relative size-full" role="presentation">
        <defs>
          <linearGradient id="dialStroke" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.06" />
            <stop offset="55%" stopColor="currentColor" stopOpacity="0.35" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        <g className="text-foreground">
          <circle cx="200" cy="200" r="186" fill="none" stroke="url(#dialStroke)" strokeWidth="1" />
          <circle cx="200" cy="200" r="150" fill="none" stroke="url(#dialStroke)" strokeWidth="1" />
        </g>

        {/* Dial ticks */}
        <g className="text-primary">
          {bars.map((_, i) => {
            const angle = (i / bars.length) * 360;
            const emphasis = i % 4 === 0;
            const len = emphasis ? 22 : 11;
            const opacity = emphasis ? 0.85 : 0.32;
            return (
              <line
                key={i}
                x1="200"
                y1="34"
                x2="200"
                y2={34 + len}
                stroke="currentColor"
                strokeWidth={emphasis ? 1.6 : 1}
                strokeOpacity={opacity}
                transform={`rotate(${angle} 200 200)`}
              />
            );
          })}
        </g>

        {/* Needle */}
        <g className="text-primary">
          <line
            x1="200"
            y1="200"
            x2="200"
            y2="70"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            transform="rotate(38 200 200)"
          />
          <circle cx="200" cy="200" r="5" fill="currentColor" />
        </g>

        {/* Inner waveform */}
        <g className="text-primary">
          {Array.from({ length: 27 }).map((_, i) => {
            const x = 116 + i * 6.5;
            const h = Math.round((8 + Math.abs(Math.sin(i * 0.72)) * 46 * (1 - Math.abs(i - 13) / 26)) * 100) / 100;
            return (
              <rect
                key={i}
                x={x}
                y={200 - h / 2}
                width="2"
                height={h}
                rx="1"
                fill="currentColor"
                fillOpacity={Math.round((0.25 + (h / 60) * 0.6) * 1000) / 1000}
                style={{
                  animation: `pulse-ring 0s`,
                  transformOrigin: "center",
                }}
              />
            );
          })}
        </g>
      </svg>

      {/* Scan sheen */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
        <div
          className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-primary/10 to-transparent"
          style={{ animation: "scan 7s linear infinite" }}
        />
      </div>
    </div>
  );
}
