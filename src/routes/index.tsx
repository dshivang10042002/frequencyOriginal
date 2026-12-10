import { createFileRoute, Link } from "@tanstack/react-router";
import { Mic, Radio, Users, ShieldCheck, Languages, AudioLines } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/Reveal";
import { FrequencyDial } from "@/components/FrequencyDial";
import { LiveGroups } from "@/components/LiveGroups";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Frequency — Live Push-to-Talk Voice for India" },
      {
        name: "description",
        content:
          "Hold to speak, release to listen. Frequency is a live push-to-talk voice platform built for India — channels in your language, safety first.",
      },
      { property: "og:title", content: "Frequency — Live Push-to-Talk Voice for India" },
      {
        property: "og:description",
        content:
          "Hold to speak, release to listen. Live voice channels in your language, built for India.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const steps = [
  {
    icon: Radio,
    title: "Find your channel",
    body: "Browse live rooms by language, city or interest — or open one of your own in seconds.",
  },
  {
    icon: Mic,
    title: "Press to speak",
    body: "Hold the button, say your piece, release. One voice at a time, so nobody talks over anyone.",
  },
  {
    icon: AudioLines,
    title: "Listen in real time",
    body: "Everyone on the channel hears you the moment you speak. No recordings, no waiting.",
  },
  {
    icon: Users,
    title: "Stay connected",
    body: "Keep your favourite channels close and get a nudge when your people come on air.",
  },
];

const features = [
  {
    icon: Radio,
    label: "Voice channels",
    title: "Rooms that feel alive",
    body: "Small rooms for your circle, open rooms for the country. Every channel has its own frequency, its own rhythm and its own crowd.",
  },
  {
    icon: Languages,
    label: "Language first",
    title: "Talk the way you talk",
    body: "Hindi, Tamil, Telugu, Bengali, Marathi, Kannada, Punjabi — pick a language and land in a room where you never have to translate yourself.",
  },
  {
    icon: ShieldCheck,
    label: "Safety by design",
    title: "Calm by default",
    body: "Moderator controls, one-tap reporting and quiet channels for newcomers. Built so the loudest voice is never the only one.",
  },
];

function Landing() {
  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="grain bg-hero-glow relative overflow-hidden">
        <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative mx-auto grid w-full max-w-6xl gap-14 px-5 pt-20 pb-24 sm:px-8 sm:pt-28 sm:pb-32 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-8">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-surface/50 px-3.5 py-1.5 text-xs tracking-wide text-primary backdrop-blur">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
              </span>
              Now tuning across India
            </span>

            <h1 className="mt-7 font-serif text-[2.7rem] leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.25rem]">
              Find the people
              <br />
              <span className="text-gradient-amber italic">on your frequency.</span>
            </h1>

            <p className="mt-7 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Frequency is live push-to-talk voice, made for India. Hold the button, speak your
              mind, release — and hear a real human answer back in your own language.
            </p>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild variant="hero" size="xl">
                <Link to="/login">Join the Frequency</Link>
              </Button>
              <Button asChild variant="quiet" size="xl">
                <Link to="/discover">Explore channels</Link>
              </Button>
            </div>

            <dl className="mt-14 grid max-w-md grid-cols-3 gap-6 border-t border-border/60 pt-7">
              {[
                { k: "12+", v: "Languages" },
                { k: "<200ms", v: "Voice latency" },
                { k: "0", v: "Recordings kept" },
              ].map((s) => (
                <div key={s.v}>
                  <dt className="font-serif text-2xl text-foreground">{s.k}</dt>
                  <dd className="mt-1 text-xs tracking-wide text-muted-foreground">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative">
            <div className="animate-fade-up [animation-delay:180ms] mx-auto w-full max-w-[28rem]">
              <div className="dial-stage ring-1 ring-inset ring-border p-6 sm:p-8">
                <FrequencyDial />
              </div>
            </div>
          </div>
        </div>
        <div className="h-px w-full bg-gradient-to-r from-transparent via-border to-transparent" />
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how" className="relative mx-auto w-full max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-[2.75rem]">
            Four presses from silence to conversation
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            No feeds to scroll, no typing, no waiting for a reply. Just a channel, a button and a
            voice on the other end.
          </p>
        </Reveal>

        <div className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-border/70 bg-border/40 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <Reveal key={step.title} delay={i * 90}>
              <div className="group h-full bg-card/70 p-8 transition-colors duration-500 hover:bg-card">
                <div className="flex items-center justify-between">
                  <span className="flex size-11 items-center justify-center rounded-full border border-primary/25 text-primary transition-all duration-500 group-hover:border-primary/60 group-hover:scale-105">
                    <step.icon className="size-[1.1rem]" />
                  </span>
                  <span className="font-serif text-sm text-muted-foreground">
                    0{i + 1}
                  </span>
                </div>
                <h3 className="mt-6 font-serif text-xl tracking-tight">{step.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------- Live groups demo ---------- */}
      <LiveGroups />

      {/* ---------- Features ---------- */}
      <section id="about" className="grain relative border-y border-border/60 bg-surface/30">
        <div className="relative mx-auto w-full max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">Why Frequency</p>
            <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-[2.75rem]">
              A quieter kind of social
            </h2>
          </Reveal>

          <div className="mt-16 grid gap-8 lg:grid-cols-3">
            {features.map((f, i) => (
              <Reveal key={f.label} delay={i * 110}>
                <article className="card-premium group h-full overflow-hidden rounded-2xl p-8 transition-all duration-500 hover:-translate-y-1 hover:border-primary/50">
                  <span className="flex size-11 items-center justify-center rounded-full border border-primary/25 text-primary transition-colors duration-500 group-hover:border-primary/60">
                    <f.icon className="size-[1.1rem]" />
                  </span>
                  <p className="eyebrow mt-6">{f.label}</p>
                  <h3 className="mt-3 font-serif text-2xl tracking-tight">{f.title}</h3>
                  <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                  <div className="mt-7 flex h-6 items-end gap-[3px]" aria-hidden="true">
                    {Array.from({ length: 22 }).map((_, b) => (
                      <span
                        key={b}
                        className="w-[3px] rounded-full bg-primary/25 transition-all duration-500 group-hover:bg-primary/50"
                        style={{ height: `${Math.round(18 + Math.abs(Math.sin(b * 0.9)) * 82)}%` }}
                      />
                    ))}
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Closing CTA ---------- */}
      <section id="contact" className="bg-hero-glow relative">
        <div className="relative mx-auto w-full max-w-3xl px-5 py-24 text-center sm:px-8 sm:py-32">
          <Reveal>
            <p className="eyebrow">Open channel</p>
            <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-5xl">
              Someone is already talking.
              <br />
              <span className="italic text-primary">Say something back.</span>
            </h2>
            <p className="mx-auto mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
              Frequency is opening in phases. Claim your handle now and be on air from day one.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild variant="hero" size="xl">
                <Link to="/login">Get started</Link>
              </Button>
              <Button asChild variant="ghost" size="xl">
                <Link to="/discover">See what's live</Link>
              </Button>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
