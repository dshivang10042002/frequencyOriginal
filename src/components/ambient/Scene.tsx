const many = (n: number) => Array.from({ length: n }, (_, i) => i);

const css = `
@keyframes amb-drift{50%{transform:translateY(-6px)}}
@keyframes amb-blink{50%{opacity:.25}}
@keyframes amb-wave{50%{transform:translateX(-24px)}}
@keyframes amb-bar{50%{transform:scaleY(.3)}}
.amb *{transform-box:fill-box;transform-origin:bottom}
@media (prefers-reduced-motion:reduce){.amb *{animation:none!important}}`;

const move = (name: string, secs: number, delay = 0) => ({ animation: `amb-${name} ${secs}s ease-in-out ${delay}s infinite` });

function Study() {
  return (
    <>
      <rect x="290" y="30" width="220" height="150" rx="10" fill="#0b1d33" />
      <circle cx="465" cy="65" r="18" fill="#fde9a9" />
      <path d="M400 30v150M290 105h220" stroke="#7a5238" strokeWidth="6" />
      {[40, 620].map((x) => (
        <g key={x}>
          {many(3).map((row) => (
            <g key={row}>
              {many(9).map((b) => (
                <rect key={b} x={x + b * 15} y={40 + row * 55 + (b % 3) * 4} width="11" height={42 - (b % 3) * 4}
                  fill={["#c9704f", "#e0b45c", "#6fa58a", "#7d8cc4"][(b + row) % 4]} />
              ))}
              <rect x={x - 5} y={82 + row * 55} width="145" height="6" fill="#7a5238" />
            </g>
          ))}
        </g>
      ))}
      <rect y="262" width="800" height="38" fill="#6b442d" />
      <path d="M170 262v-70l45-20" stroke="#d8d2c4" strokeWidth="5" fill="none" />
      <path d="M200 160l45-8 14 32z" fill="#e0b45c" />
      <path d="M232 180l-45 82h120z" fill="#fde9a9" opacity=".18" style={move("blink", 6)} />
      <path d="M350 262q25-18 50 0q25-18 50 0z" fill="#f4efe2" />
    </>
  );
}

function Chill() {
  return (
    <>
      <circle cx="400" cy="185" r="55" fill="#ffd08a" style={move("drift", 9)} />
      <rect y="200" width="800" height="100" fill="#3d3566" />
      {many(3).map((i) => (
        <path key={i} d={`M-40 ${222 + i * 25}q40-10 80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0`}
          stroke="#ffd08a" strokeOpacity=".35" strokeWidth="3" fill="none" style={move("wave", 5 + i)} />
      ))}
      <path d="M690 300q-10-90 25-150" stroke="#1d1430" strokeWidth="10" fill="none" />
      <path d="M715 150q-55-20-80 15q45-10 80-15q-20-45-65-40q40 10 65 40q35-35 75-15q-40-5-75 15q45 5 55 45q-20-30-55-45" fill="#1d1430" />
    </>
  );
}

function Night() {
  return (
    <>
      {many(36).map((i) => (
        <circle key={i} cx={(i * 137) % 800} cy={(i * 53) % 150} r="1.6" fill="#fff" style={move("blink", 3, i % 5)} />
      ))}
      <circle cx="660" cy="60" r="28" fill="#f2f0d8" />
      {many(12).map((i) => {
        const h = 60 + ((i * 47) % 90);
        return (
          <g key={i}>
            <rect x={i * 68} y={300 - h} width="60" height={h} fill="#0b0f24" />
            {many(6).map((w) => (
              <rect key={w} x={i * 68 + 12 + (w % 2) * 24} y={312 - h + Math.floor(w / 2) * 18} width="10" height="8"
                fill="#ffcf6b" opacity={(i + w) % 3 ? 0.9 : 0.15} />
            ))}
          </g>
        );
      })}
    </>
  );
}

function Gaming() {
  return (
    <>
      {many(17).map((i) => <path key={i} d={`M400 190L${(i - 6) * 160} 300`} stroke="#c77dff" strokeOpacity=".5" />)}
      {[205, 225, 252, 290].map((y) => <path key={y} d={`M0 ${y}h800`} stroke="#c77dff" strokeOpacity=".5" />)}
      {[[90, 80, "#4cc9f0"], [690, 70, "#f72585"], [180, 150, "#f9c74f"], [610, 160, "#90f1a0"]].map(([x, y, c], i) => (
        <rect key={i} x={x} y={y} width="30" height="30" rx="6" fill="none" stroke={String(c)} strokeWidth="5" style={move("drift", 4 + i)} />
      ))}
    </>
  );
}

function Music() {
  return (
    <>
      <path d="M120 0L40 300h220zM680 0L540 300h220z" fill="#fff" opacity=".07" style={move("blink", 4)} />
      {many(40).map((i) => (
        <rect key={i} x={i * 20 + 3} y={300 - (30 + ((i * 29) % 70))} width="12" height={30 + ((i * 29) % 70)} rx="4"
          fill="#5eead4" opacity=".55" style={move("bar", 1 + (i % 5) * 0.2, (i % 7) * 0.1)} />
      ))}
    </>
  );
}

const SCENES = { study: Study, chill: Chill, night: Night, gaming: Gaming, music: Music };

export function Scene({ type }: { type: keyof typeof SCENES }) {
  const Art = SCENES[type];
  return (
    <svg aria-hidden="true" viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" className="amb pointer-events-none absolute inset-0 size-full">
      <style>{css}</style>
      <Art />
    </svg>
  );
}
