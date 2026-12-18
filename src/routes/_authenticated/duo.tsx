import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, MessageCircle, Mic, Users, type LucideIcon } from "lucide-react";

import { PagePlaceholder } from "@/components/PagePlaceholder";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { STILL_SEARCHING_AFTER_S, useDuoMatch, type DuoMode } from "@/hooks/useDuoMatch";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/duo")({
  head: () => ({
    meta: [
      { title: "Duo — Frequency" },
      {
        name: "description",
        content: "Get matched 1-on-1 with someone who shares your interests and talk, voice only.",
      },
      { property: "og:title", content: "Duo — Frequency" },
      {
        property: "og:description",
        content: "A private voice room for two, matched by shared interests.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DuoPage,
});

function formatElapsed(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const MODES: { value: DuoMode; icon: LucideIcon; title: string; body: string }[] = [
  {
    value: "voice",
    icon: Mic,
    title: "Voice + chat",
    body: "Talk live, with a text chat beside the voice.",
  },
  {
    value: "chat",
    icon: MessageCircle,
    title: "Chat only",
    body: "Just type. No microphone, no voice call.",
  },
];

function DuoPage() {
  const [mode, setMode] = useState<DuoMode>("voice");
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const tags = profile?.interest_tags ?? [];

  const duo = useDuoMatch({
    userId: user?.id ?? null,
    onMatched: (id) => void navigate({ to: "/channel", search: { id } }),
  });

  const searching = duo.phase === "searching" || duo.phase === "matched";

  return (
    <PagePlaceholder
      eyebrow="Duo"
      title="One conversation. Two people."
      description="We pair you with someone who shares at least one of your interests and open a private room for the two of you. Talk out loud, or just type."
    >
      <div aria-live="polite">
        {searching ? (
          <div className="flex flex-col items-center gap-6 py-4 text-center">
            <div className="relative grid size-28 place-items-center">
              <span className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
              <span className="absolute inset-4 animate-pulse rounded-full bg-primary/20" />
              <Users className="relative size-8 text-primary" />
            </div>

            {duo.phase === "matched" ? (
              <p className="flex items-center gap-2 text-lg">
                <Loader2 className="size-4 animate-spin" /> Match found. Joining the room…
              </p>
            ) : (
              <>
                <div>
                  <p className="font-serif text-2xl tracking-tight">
                    {duo.stillSearching ? "Still searching…" : "Finding your Duo…"}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {duo.stillSearching
                      ? "Not many people with shared interests are online right now. You can keep waiting, or cancel and try later."
                      : mode === "chat"
                        ? "Looking for someone who shares your interests and wants to chat."
                        : "Looking for someone who shares your interests and wants to talk."}
                  </p>
                  <p className="mt-3 font-mono text-sm tabular-nums text-muted-foreground">
                    {formatElapsed(duo.elapsed)}
                    {!duo.stillSearching &&
                      ` · up to ${STILL_SEARCHING_AFTER_S}s for a quick match`}
                  </p>
                </div>
                <Button variant="quiet" onClick={() => void duo.cancel()}>
                  Cancel
                </Button>
              </>
            )}
          </div>
        ) : duo.phase === "expired" ? (
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm text-muted-foreground">
              No one with a shared interest was available this time. Try again in a bit, or add more
              interests to widen your chances.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="hero" onClick={() => void duo.start(mode)}>
                Try again
              </Button>
              <Button asChild variant="quiet">
                <Link to="/settings">Edit interests</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-6">
            <div>
              <p className="eyebrow">Your interests</p>
              {tags.length > 0 ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {tags.map((t) => (
                    <li
                      key={t}
                      className="rounded-full border border-primary/30 px-3 py-1 text-sm text-primary"
                    >
                      {t}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  {duo.phase === "no-tags"
                    ? "Add at least one interest so we can match you."
                    : "You haven't added any interests yet. Add a few so we can find your match."}
                </p>
              )}
              <Link
                to="/settings"
                className="mt-3 inline-block text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                {tags.length > 0 ? "Edit interests" : "Add interests"}
              </Link>
            </div>

            {duo.error && <p className="text-sm text-red-500">{duo.error}</p>}

            {tags.length > 0 && (
              <div role="radiogroup" aria-label="How do you want to talk?" className="w-full">
                <p className="eyebrow">How do you want to talk?</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {MODES.map((m) => {
                    const selected = mode === m.value;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setMode(m.value)}
                        className={cn(
                          "flex items-start gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                          selected
                            ? "border-primary bg-primary/10"
                            : "border-border/70 hover:border-primary/40",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border",
                            selected
                              ? "border-primary/50 text-primary"
                              : "border-border text-muted-foreground",
                          )}
                        >
                          <m.icon className="size-4" />
                        </span>
                        <span>
                          <span className="block text-sm font-medium">{m.title}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                            {m.body}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  You&apos;ll only be matched with someone who picked the same.
                </p>
              </div>
            )}

            <div className="flex flex-col items-start gap-3">
              {tags.length > 0 ? (
                <Button
                  variant="hero"
                  size="lg"
                  onClick={() => void duo.start(mode)}
                  disabled={!profile}
                >
                  <Users className="size-4" /> Find a Duo Match
                </Button>
              ) : (
                <Button asChild variant="hero" size="lg">
                  <Link to="/settings">Add interests to start</Link>
                </Button>
              )}
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                {mode === "chat" ? (
                  <MessageCircle className="size-3.5" />
                ) : (
                  <Mic className="size-3.5" />
                )}
                {mode === "chat" ? "Text only" : "Voice + chat"} · private room for two · leave
                anytime
              </p>
            </div>
          </div>
        )}
      </div>
    </PagePlaceholder>
  );
}
