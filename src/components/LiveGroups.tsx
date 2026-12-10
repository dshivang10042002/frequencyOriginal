import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Mic, Radio, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/Reveal";
import { cn } from "@/lib/utils";

type Group = {
  id: string;
  name: string;
  language: string;
  topic: string;
  listeners: number;
  speakers: string[];
};

const GROUPS: Group[] = [
  {
    id: "mumbai-local",
    name: "Mumbai Local 8:40",
    language: "Hindi / Marathi",
    topic: "Commute banter, traffic calls, chai stops",
    listeners: 214,
    speakers: ["Rhea", "Imran", "Sagar"],
  },
  {
    id: "chennai-night",
    name: "Chennai Night Shift",
    language: "Tamil",
    topic: "Late shift crew, music requests, quiet company",
    listeners: 96,
    speakers: ["Divya", "Karthik"],
  },
  {
    id: "delhi-cricket",
    name: "Cricket Corner",
    language: "Hindi",
    topic: "Ball-by-ball reactions with total strangers",
    listeners: 431,
    speakers: ["Aman", "Pooja", "Vikram"],
  },
  {
    id: "startup-adda",
    name: "Startup Adda",
    language: "English / Bengali",
    topic: "Founders trading notes before standup",
    listeners: 128,
    speakers: ["Ankita", "Soumya"],
  },
];

function Waveform({ active }: { active: boolean }) {
  const bars = 26;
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
            animation: active
              ? `pulse 0.9s ease-in-out ${i * 40}ms infinite alternate`
              : undefined,
          }}
        />
      ))}
    </div>
  );
}

function GroupCard({ group, index }: { group: Group; index: number }) {
  const [speakerIndex, setSpeakerIndex] = useState(0);
  const [onAir, setOnAir] = useState(false);
  const [holding, setHolding] = useState(false);
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    const cycle = window.setInterval(
      () => {
        setOnAir((v) => {
          if (v) return false;
          setSpeakerIndex((s) => (s + 1) % group.speakers.length);
          return true;
        });
      },
      2200 + index * 350,
    );
    return () => window.clearInterval(cycle);
  }, [group.speakers.length, index]);

  const speaking = holding || onAir;
  const speakerName = holding ? "You" : group.speakers[speakerIndex];

  return (
    <article className="card-premium group h-full overflow-hidden rounded-2xl p-6 transition-all duration-500 hover:-translate-y-1 hover:border-primary/50">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{group.language}</p>
          <h3 className="mt-2 font-serif text-xl tracking-tight">{group.name}</h3>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/30 px-2.5 py-1 text-[0.65rem] tracking-wide text-primary">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
          </span>
          LIVE
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{group.topic}</p>

      <div className="mt-5 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Users className="size-3.5" /> {group.listeners} listening
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Radio className="size-3.5" /> {group.speakers.length + 1} on mic
        </span>
      </div>

      <div className="panel-instrument mt-5 rounded-xl border border-border p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs tracking-wide text-muted-foreground">
            {speaking ? (
              <span className="text-primary">{speakerName} is speaking…</span>
            ) : (
              "Channel open — nobody on air"
            )}
          </p>
        </div>
        <div className="mt-3">
          <Waveform active={speaking} />
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button
          type="button"
          aria-label={`Hold to talk in ${group.name}`}
          onPointerDown={() => {
            setHolding(true);
            setJoined(true);
          }}
          onPointerUp={() => setHolding(false)}
          onPointerLeave={() => setHolding(false)}
          onPointerCancel={() => setHolding(false)}
          className={cn(
            "inline-flex flex-1 select-none items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-sm tracking-wide transition-all duration-300",
            holding
              ? "border-primary bg-primary/20 text-primary shadow-glow scale-[0.98]"
              : "border-primary/35 text-foreground hover:border-primary/70",
          )}
        >
          <Mic className="size-4" />
          {holding ? "You're on air" : joined ? "Hold to talk again" : "Hold to talk"}
        </button>
        <Button asChild variant="quiet" size="sm">
          <Link to="/channel">Join</Link>
        </Button>
      </div>
    </article>
  );
}

export function LiveGroups() {
  const sectionRef = useRef<HTMLElement>(null);

  return (
    <section
      ref={sectionRef}
      id="live"
      className="grain relative border-y border-border/60 bg-surface/20"
    >
      <div className="scanlines pointer-events-none absolute inset-0 opacity-25" />
      <div className="relative mx-auto w-full max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">Live right now — demo</p>
          <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-[2.75rem]">
            Rooms already on air
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            This is a taste of the real thing. Press and hold the mic on any room to feel the
            walkie-talkie rhythm — one voice at a time, release to listen.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-6 sm:grid-cols-2">
          {GROUPS.map((g, i) => (
            <Reveal key={g.id} delay={i * 90}>
              <GroupCard group={g} index={i} />
            </Reveal>
          ))}
        </div>

        <Reveal delay={200}>
          <div className="mt-12 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <Button asChild variant="hero" size="lg">
              <Link to="/login">Create your handle to speak for real</Link>
            </Button>
            <p className="text-xs text-muted-foreground">
              Demo rooms are simulated — no audio is recorded or transmitted.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
