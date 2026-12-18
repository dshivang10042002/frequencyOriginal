import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AudioLines,
  Eye,
  MessageCircle,
  Mic,
  Radio,
  UserPlus,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

import { PageShell } from "@/components/PageShell";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: "How it works — Frequency" },
      {
        name: "description",
        content:
          "From signing up to your first conversation: find a channel, tap to talk, chat, make friends and try Duo on Frequency.",
      },
      { property: "og:title", content: "How it works — Frequency" },
      {
        property: "og:description",
        content: "A step-by-step guide to live voice, chat, friends and Duo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HowItWorksPage,
});

type Step = { icon: LucideIcon; title: string; body: string; link?: { to: string; label: string } };

const STEPS: Step[] = [
  {
    icon: UserRound,
    title: "Create your handle",
    body: "Sign up, pick a username and add a photo if you like. No phone number needed.",
    link: { to: "/login", label: "Sign up" },
  },
  {
    icon: Radio,
    title: "Find a channel",
    body: "Browse Discover and filter by language or topic, or search by name. Got a frequency code from a friend? Type it in to join their room, even a private one.",
    link: { to: "/discover", label: "Open Discover" },
  },
  {
    icon: Eye,
    title: "Step into the room",
    body: "See who else is there and whether they're active or idle. Channel cards show how many people are on air right now.",
  },
  {
    icon: Mic,
    title: "Tap to talk",
    body: "Tap the big button to open your mic and tap again to mute. You can press Space instead. Everyone can talk at once, like a real conversation, so leave people room to finish. You always start muted, and Listen only hides the button entirely.",
  },
  {
    icon: MessageCircle,
    title: "Type when you'd rather",
    body: "Every room has a chat panel beside the voice. It's handy for sharing a name or a link, or for a quiet moment.",
  },
  {
    icon: UserPlus,
    title: "Make friends",
    body: "Add someone from a room's member list, or search by username. Once they accept you can message them privately, or start a group chat with several friends.",
    link: { to: "/friends", label: "Go to Friends" },
  },
  {
    icon: Users,
    title: "Or try Duo",
    body: "Add a few interests in Settings, then tap Find a Duo Match. We pair you with someone who shares at least one, in a private room for two. Choose voice with chat, or chat only if you'd rather just type; you're only matched with someone who chose the same. Leave whenever you like. The room is deleted once you've both gone.",
    link: { to: "/duo", label: "Try Duo" },
  },
];

const OWNER_POINTS = [
  "Create a channel in a few seconds: a name, a short description, a topic and a language.",
  "Make it public so anyone signed in can find it on Discover, or private so only people with your frequency code can join.",
  "Every channel gets its own frequency code, like 91.5, that you can share with friends.",
  "A channel lives while people are in its room. Once everyone has left it closes, and its frequency is freed for someone else.",
  "As owner you can remove people who break the Community Guidelines.",
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "Do I need a microphone?",
    a: "No. You can join any room and just listen, and use the text chat. You only need a mic when you want to talk.",
  },
  {
    q: "Is my voice recorded?",
    a: "Frequency doesn't record voice rooms. Text chat and messages are stored so they're there when you come back.",
  },
  {
    q: "How many people fit in a channel?",
    a: "Channels hold up to 50 people. A channel card tells you how full it is.",
  },
  {
    q: "Can I use Duo without talking out loud?",
    a: "Yes. Choose Chat only before you search. You'll be matched with someone else who wants to type, in a text-only room with no microphone and no voice connection. If you both like each other, you can add each other as friends.",
  },
  {
    q: "What happens to a channel when everyone leaves?",
    a: "It closes. A channel only exists while people are in its room, so a few minutes after the last person leaves it is deleted along with its chat, and its frequency becomes free for a new channel. Step out for a moment and come back and you're fine.",
  },
  {
    q: "What is a frequency code?",
    a: "A short number like 91.5 that identifies a channel, like a station on a radio dial. Public channels show theirs on the card. For a private channel, the owner shares the code with the people they want to invite.",
  },
  {
    q: "Why did my mic turn itself off?",
    a: "So it's never left on by accident. Your mic switches off if the tab stays in the background for a few seconds, you leave the room, your connection drops, or the browser takes away mic access. Just tap to talk again.",
  },
  {
    q: "Who can message me?",
    a: "Only your friends. Someone has to send you a request and you have to accept it first. You can decline, and a declined person can't keep asking.",
  },
  {
    q: "How do I report someone?",
    a: "Go to the Contact page and choose “Report a user or channel”. Tell us the channel name or frequency code and roughly when it happened. The Community Guidelines explain what isn't allowed.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes. Frequency runs in your phone's browser as well as on a laptop. Allow microphone access when your browser asks.",
  },
];

function HowItWorksPage() {
  const { session } = useAuth();
  const signedIn = !!session;

  return (
    <PageShell
      eyebrow="How it works"
      title="From silence to conversation in a few taps"
      description="No feeds to scroll and nothing to set up. Here's the whole journey, from signing up to your first live conversation."
    >
      {/* Steps */}
      <section className="mx-auto w-full max-w-5xl px-5 py-16 sm:px-8 sm:py-20">
        <ol className="space-y-5">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <Reveal delay={Math.min(i, 3) * 80}>
                <div className="card-premium flex gap-5 rounded-2xl p-6 sm:gap-6 sm:p-7">
                  <div className="flex flex-col items-center gap-3">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full border border-primary/30 text-primary">
                      <step.icon className="size-5" />
                    </span>
                    <span className="font-serif text-sm text-muted-foreground">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-serif text-xl tracking-tight sm:text-2xl">{step.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                      {step.body}
                    </p>
                    {step.link && (
                      <Link
                        to={step.link.to}
                        className="mt-4 inline-block text-sm text-primary underline-offset-4 hover:underline"
                      >
                        {step.link.label} →
                      </Link>
                    )}
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      {/* Run your own channel */}
      <section className="grain relative border-y border-border/60 bg-surface/30">
        <div className="relative mx-auto grid w-full max-w-5xl gap-10 px-5 py-16 sm:px-8 sm:py-20 md:grid-cols-[1fr_1.3fr]">
          <Reveal>
            <p className="eyebrow">Run your own</p>
            <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
              Open a channel of your own
            </h2>
            <div className="mt-6 flex items-center gap-3 text-primary">
              <AudioLines className="size-5" />
              <span className="text-sm">
                Public channels also appear on our home page while people are in them.
              </span>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <ul className="space-y-4 text-sm leading-relaxed">
              {OWNER_POINTS.map((p) => (
                <li key={p} className="flex gap-3">
                  <span
                    className="mt-2 size-1 shrink-0 rounded-full bg-primary/70"
                    aria-hidden="true"
                  />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            <Button asChild variant="quiet" className="mt-6">
              <Link to={signedIn ? "/create-channel" : "/login"}>
                {signedIn ? "Create a channel" : "Sign up to create one"}
              </Link>
            </Button>
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto w-full max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
        <Reveal>
          <p className="eyebrow">Good to know</p>
          <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
            Questions people ask
          </h2>
        </Reveal>
        <Reveal delay={100}>
          <Accordion type="single" collapsible className="mt-8">
            {FAQ.map((item, i) => (
              <AccordionItem key={item.q} value={`q${i}`}>
                <AccordionTrigger className="text-left font-serif text-lg tracking-tight">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </section>

      {/* CTA */}
      <section className="border-t border-border/60">
        <div className="mx-auto w-full max-w-5xl px-5 py-20 sm:px-8 sm:py-24">
          <Reveal>
            <h2 className="max-w-xl font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
              Ready? Pick a room.
            </h2>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="hero" size="lg">
                <Link to={signedIn ? "/discover" : "/login"}>
                  {signedIn ? "Browse channels" : "Join the Frequency"}
                </Link>
              </Button>
              <Button asChild variant="quiet" size="lg">
                <Link to="/about">About Frequency</Link>
              </Button>
              <Button asChild variant="ghost" size="lg">
                <Link to="/contact">Still have a question?</Link>
              </Button>
            </div>
          </Reveal>
        </div>
      </section>
    </PageShell>
  );
}
