import { createFileRoute, Link } from "@tanstack/react-router";

import { PagePlaceholder } from "@/components/PagePlaceholder";

export const Route = createFileRoute("/guidelines")({
  head: () => ({
    meta: [
      { title: "Community Guidelines — Frequency" },
      {
        name: "description",
        content:
          "How we keep Frequency's live voice channels welcoming: be respectful, stay safe, protect privacy, and how to report a problem.",
      },
      { property: "og:title", content: "Community Guidelines — Frequency" },
      {
        property: "og:description",
        content: "The ground rules for live voice and chat on Frequency.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GuidelinesPage,
});

type Section = { id: string; title: string; intro?: string; points: string[] };

const SECTIONS: Section[] = [
  {
    id: "respect",
    title: "Be respectful",
    intro:
      "Frequency is live, so there is no edit button. Say what you would say to someone's face.",
    points: [
      "Disagree with ideas, not people. No insults, bullying, threats or targeted harassment.",
      "No hate speech. That includes attacks on someone's caste, religion, region, language, gender, sexual orientation, disability or appearance.",
      "Don't talk over people on purpose, and don't keep going when someone asks you to stop.",
    ],
  },
  {
    id: "safety",
    title: "Keep everyone safe",
    points: [
      "No sexual content or sexual talk in channels. Anything sexual involving minors is banned outright and will be reported to the authorities.",
      "No graphic violence, and never encourage anyone to hurt themselves or others.",
      "If someone in a room sounds like they are in danger, encourage them to get help. In India, 112 is the emergency number, and Tele-MANAS (14416) offers free mental health support.",
      "Duo is a private room for two. Respect it when the other person wants to leave. They can go at any time, and you shouldn't pressure them to stay.",
    ],
  },
  {
    id: "privacy",
    title: "Protect privacy",
    points: [
      "Don't record, screenshot or share someone's voice, messages or personal details without their clear permission.",
      "Never ask for or share phone numbers, home addresses, OTPs, passwords or bank details. Nobody on Frequency needs your OTP.",
      "Don't try to find out who someone is outside the app, and don't share who they are with others.",
    ],
  },
  {
    id: "honesty",
    title: "Be who you are",
    points: [
      "Don't pretend to be another person, a public figure, or part of the Frequency team.",
      "Channel names, descriptions and interests must follow these guidelines too, not just what you say out loud.",
    ],
  },
  {
    id: "spam",
    title: "No spam, scams or ads",
    points: [
      "No unsolicited promotions, referral or follow-for-follow campaigns, or repeated copy-paste messages.",
      "No scams, phishing, fake giveaways, investment or loan pitches, or links to malicious sites.",
      "Don't flood a room with noise, music or sound effects, or leave an open mic broadcasting to everyone.",
    ],
  },
  {
    id: "voice",
    title: "Voice etiquette",
    intro: "Rooms are open conversations, so several people can talk at the same time.",
    points: [
      "Mute when you aren't talking, especially if you are somewhere noisy.",
      "Use headphones when you can. It stops echo for everyone else.",
      "Give people room to finish. A quick pause makes conversations easier to join.",
    ],
  },
  {
    id: "law",
    title: "Follow the law",
    points: [
      "Don't use Frequency to plan, promote or arrange anything illegal, including selling illegal goods or sharing pirated material.",
      "Don't incite violence or unrest, or spread content meant to deceive people in ways that could cause harm.",
    ],
  },
  {
    id: "owners",
    title: "If you run a channel",
    points: [
      "Owners and moderators set the tone. You can remove or ban members from your channel when they break these rules.",
      "Use that power fairly. Don't ban people for disagreeing with you, and don't use it to harass anyone.",
      "You are responsible for your channel's name, description and topic.",
    ],
  },
  {
    id: "reporting",
    title: "Reporting and enforcement",
    intro: "If something isn't right, tell us.",
    points: [
      "Use the Contact page and choose \u201cReport a user or channel\u201d. Include the channel name or frequency code and roughly when it happened.",
      "Frequency doesn't record voice rooms, so describe what you heard as clearly as you can. Text chat messages are saved and can be reviewed.",
      "Depending on how serious it is, we may remove content, remove someone from a channel, or restrict their account.",
      "If you are in immediate danger, contact local emergency services first (112 in India).",
    ],
  },
];

function GuidelinesPage() {
  return (
    <PagePlaceholder
      eyebrow="Community"
      title="Community Guidelines"
      description="Live voice only works when people feel comfortable speaking. These are the ground rules that keep Frequency welcoming for everyone."
    >
      <nav aria-label="On this page">
        <p className="eyebrow">On this page</p>
        <ol className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          {SECTIONS.map((s, i) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="inline-flex gap-3 text-muted-foreground transition-colors hover:text-foreground"
              >
                <span className="font-serif text-primary/80">{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-10 space-y-10 border-t border-border/60 pt-10">
        {SECTIONS.map((s, i) => (
          <section key={s.id} id={s.id} className="scroll-mt-24">
            <div className="flex items-baseline gap-4">
              <span className="font-serif text-sm text-primary/80">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h2 className="font-serif text-2xl tracking-tight">{s.title}</h2>
            </div>
            {s.intro && (
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{s.intro}</p>
            )}
            <ul className="mt-4 space-y-3 text-sm leading-relaxed">
              {s.points.map((p) => (
                <li key={p} className="flex gap-3">
                  <span
                    className="mt-2 size-1 shrink-0 rounded-full bg-primary/70"
                    aria-hidden="true"
                  />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-12 flex flex-col gap-3 border-t border-border/60 pt-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>Last updated 12 December 2026.</p>
        <p>
          Something to report or ask?{" "}
          <Link to="/contact" className="text-primary underline underline-offset-4">
            Contact us
          </Link>
        </p>
      </div>
    </PagePlaceholder>
  );
}
