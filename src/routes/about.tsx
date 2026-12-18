import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AudioLines,
  Languages,
  MessagesSquare,
  Radio,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

import { PageShell } from "@/components/PageShell";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { LANGUAGES } from "@/lib/channels";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — Frequency" },
      {
        name: "description",
        content:
          "Frequency is a live voice platform made for India: rooms in your language, open conversation, friends and private chats.",
      },
      { property: "og:title", content: "About — Frequency" },
      {
        property: "og:description",
        content: "Live voice rooms in your language, made for India.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

const BELIEFS: { icon: LucideIcon; label: string; title: string; body: string }[] = [
  {
    icon: AudioLines,
    label: "Voice first",
    title: "Conversation over content",
    body: "No feeds to scroll and no follower counts to chase. Frequency is rooms with people in them, and the only thing to do is talk.",
  },
  {
    icon: Languages,
    label: "Your language",
    title: "Talk the way you talk",
    body: `Pick from ${LANGUAGES.length} languages, Hinglish included, and land in rooms where you never have to translate yourself.`,
  },
  {
    icon: ShieldCheck,
    label: "Calm by default",
    title: "You stay in control",
    body: "You start muted. Channel owners and moderators can remove people. Strangers can't message you, and friendships only happen when you say yes.",
  },
];

const TODAY: { icon: LucideIcon; title: string; body: string; to: string; cta: string }[] = [
  {
    icon: Radio,
    title: "Voice channels",
    body: "Open public rooms by language and topic, or private ones that only people with your frequency code can find.",
    to: "/discover",
    cta: "Browse channels",
  },
  {
    icon: Users,
    title: "Duo",
    body: "Add your interests and get matched one-to-one with someone who shares at least one. A private room for just the two of you, with voice and chat, or chat only.",
    to: "/duo",
    cta: "Find a Duo match",
  },
  {
    icon: MessagesSquare,
    title: "Friends and messages",
    body: "Add people you meet in rooms, message them privately, or start a group chat from your friends list.",
    to: "/friends",
    cta: "Find friends",
  },
];

function AboutPage() {
  const { session } = useAuth();
  const signedIn = !!session;

  return (
    <PageShell
      eyebrow="About"
      title="Voice first, in the language you actually speak."
      description="Frequency is a live voice platform made for India. Open a channel, tap to talk, and be heard in real time by people who share your language and your interests."
    >
      {/* Why */}
      <section className="mx-auto w-full max-w-5xl px-5 py-16 sm:px-8 sm:py-20">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">Why Frequency exists</p>
          <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
            A quieter kind of social
          </h2>
          <div className="mt-6 space-y-4 text-base leading-relaxed text-muted-foreground">
            <p>
              India speaks in dozens of languages, yet most online spaces are built around typing,
              endless feeds and English first. Talking to someone, really talking, is still the
              easiest way to feel connected.
            </p>
            <p>
              So we started from the other end: a room, a button, and a voice. Frequency puts you in
              a live conversation in seconds, with people who sound like you, whether that&apos;s
              Hindi, Tamil, Bengali or something in between.
            </p>
          </div>
        </Reveal>
      </section>

      {/* Beliefs */}
      <section className="grain relative border-y border-border/60 bg-surface/30">
        <div className="relative mx-auto w-full max-w-5xl px-5 py-16 sm:px-8 sm:py-20">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">What we care about</p>
            <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
              Built around three ideas
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {BELIEFS.map((b, i) => (
              <Reveal key={b.label} delay={i * 100}>
                <article className="card-premium h-full rounded-2xl p-7">
                  <span className="flex size-11 items-center justify-center rounded-full border border-primary/25 text-primary">
                    <b.icon className="size-[1.1rem]" />
                  </span>
                  <p className="eyebrow mt-6">{b.label}</p>
                  <h3 className="mt-3 font-serif text-xl tracking-tight">{b.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{b.body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* What you can do */}
      <section className="mx-auto w-full max-w-5xl px-5 py-16 sm:px-8 sm:py-20">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">What you can do today</p>
          <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
            Rooms, pairs and people
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {TODAY.map((t, i) => (
            <Reveal key={t.title} delay={i * 100}>
              <article className="card-premium flex h-full flex-col rounded-2xl p-7 transition-all duration-500 hover:-translate-y-1 hover:border-primary/50">
                <span className="flex size-11 items-center justify-center rounded-full border border-primary/25 text-primary">
                  <t.icon className="size-[1.1rem]" />
                </span>
                <h3 className="mt-6 font-serif text-xl tracking-tight">{t.title}</h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {t.body}
                </p>
                <Link
                  to={t.to}
                  className="mt-6 text-sm text-primary underline-offset-4 hover:underline"
                >
                  {t.cta} →
                </Link>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Privacy & safety */}
      <section className="grain relative border-y border-border/60 bg-surface/30">
        <div className="relative mx-auto grid w-full max-w-5xl gap-10 px-5 py-16 sm:px-8 sm:py-20 md:grid-cols-[1fr_1.2fr]">
          <Reveal>
            <p className="eyebrow">Privacy and safety</p>
            <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
              Your voice, your call
            </h2>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
              Live voice only works when people feel safe speaking. Here&apos;s how Frequency is
              designed to help.
            </p>
          </Reveal>
          <Reveal delay={100}>
            <ul className="space-y-4 text-sm leading-relaxed">
              {[
                "Frequency doesn't record voice rooms.",
                "You start every room muted, and your mic switches off on its own if you leave the page or your connection drops.",
                "Only friends can message you, and a friendship needs your acceptance first.",
                "Text chats and messages are stored so they're there when you come back.",
                "Owners and moderators can remove people from their channels.",
                "Something wrong? Report it from the Contact page and we'll look into it.",
              ].map((line) => (
                <li key={line} className="flex gap-3">
                  <span
                    className="mt-2 size-1 shrink-0 rounded-full bg-primary/70"
                    aria-hidden="true"
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-muted-foreground">
              Read the{" "}
              <Link to="/guidelines" className="text-primary underline underline-offset-4">
                Community Guidelines
              </Link>{" "}
              for the ground rules.
            </p>
          </Reveal>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto w-full max-w-5xl px-5 py-20 sm:px-8 sm:py-24">
        <Reveal>
          <h2 className="max-w-xl font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
            Come say hello
          </h2>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">
            Pick a room, tap the button, and see who&apos;s on air. New to Frequency? The guide
            shows how it works from start to finish.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="hero" size="lg">
              <Link to={signedIn ? "/discover" : "/login"}>
                {signedIn ? "Browse channels" : "Join the Frequency"}
              </Link>
            </Button>
            <Button asChild variant="quiet" size="lg">
              <Link to="/how-it-works">How it works</Link>
            </Button>
            <Button asChild variant="ghost" size="lg">
              <Link to="/contact">Contact us</Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </PageShell>
  );
}
