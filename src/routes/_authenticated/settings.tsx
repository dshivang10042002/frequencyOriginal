import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { PagePlaceholder } from "@/components/PagePlaceholder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MAX_TAG_LENGTH, MAX_TAGS, SUGGESTED_TAGS, addTags } from "@/lib/interestTags";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Frequency" },
      {
        name: "description",
        content:
          "Manage your interests for Duo matching, and audio, notification and privacy preferences for your Frequency account.",
      },
      { property: "og:title", content: "Settings — Frequency" },
      {
        property: "og:description",
        content: "Your interests, audio, notification and privacy preferences.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function InterestsEditor() {
  const { user, profile, refreshProfile } = useAuth();
  const [tags, setTags] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const initialised = useRef(false);

  // load once; later profile refetches must not overwrite what the user is editing
  useEffect(() => {
    if (profile && !initialised.current) {
      initialised.current = true;
      setTags(profile.interest_tags ?? []);
    }
  }, [profile]);

  const saved = profile?.interest_tags ?? [];
  const dirty = tags.length !== saved.length || tags.some((t, i) => t !== saved[i]);

  const commit = (raw: string) => {
    if (!raw.trim()) return;
    const res = addTags(tags, raw);
    setTags(res.tags);
    setError(res.error);
    if (!res.error || res.tags.length !== tags.length) setDraft("");
  };

  const save = async () => {
    if (!user || saving) return;
    setSaving(true);
    const { error: err } = await supabase
      .from("profiles")
      .update({ interest_tags: tags })
      .eq("id", user.id);
    setSaving(false);
    if (err) {
      toast.error("Couldn't save your interests. Try again.");
      return;
    }
    await refreshProfile();
    toast.success("Interests saved");
  };

  const suggestions = SUGGESTED_TAGS.filter((s) => !tags.includes(s));

  return (
    <section>
      <p className="eyebrow">Interests</p>
      <p className="mt-3 max-w-xl text-sm text-muted-foreground">
        Duo matches you with someone who shares at least one of these. Pick up to {MAX_TAGS}.
      </p>

      <ul className="mt-5 flex min-h-9 flex-wrap gap-2">
        {tags.map((t) => (
          <li
            key={t}
            className="flex items-center gap-1 rounded-full border border-primary/30 py-1 pl-3 pr-1.5 text-sm text-primary"
          >
            {t}
            <button
              type="button"
              onClick={() => setTags(tags.filter((x) => x !== t))}
              aria-label={`Remove ${t}`}
              className="grid size-5 place-items-center rounded-full hover:bg-primary/15"
            >
              <X className="size-3" />
            </button>
          </li>
        ))}
        {tags.length === 0 && <li className="text-sm text-muted-foreground">No interests yet.</li>}
      </ul>

      <div className="mt-4 flex max-w-md gap-2">
        <Input
          value={draft}
          maxLength={80}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commit(draft);
            } else if (e.key === "Backspace" && !draft && tags.length > 0) {
              setTags(tags.slice(0, -1));
            }
          }}
          onBlur={() => commit(draft)}
          placeholder={tags.length >= MAX_TAGS ? "Limit reached" : "Type an interest, press Enter"}
          disabled={tags.length >= MAX_TAGS}
          aria-label="Add an interest"
        />
        <Button
          variant="quiet"
          onClick={() => commit(draft)}
          disabled={!draft.trim() || tags.length >= MAX_TAGS}
        >
          Add
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {tags.length}/{MAX_TAGS} · letters, numbers and spaces, up to {MAX_TAG_LENGTH} characters
        each
      </p>
      <div className="min-h-5 text-xs text-amber-500" aria-live="polite">
        {error}
      </div>

      {suggestions.length > 0 && tags.length < MAX_TAGS && (
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => commit(s)}
              className="rounded-full border border-border/70 px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              + {s}
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 flex items-center gap-3">
        <Button variant="hero" onClick={() => void save()} disabled={!dirty || saving}>
          {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
          Save interests
        </Button>
        {dirty && !saving && (
          <button
            type="button"
            className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            onClick={() => {
              setTags(saved);
              setError(null);
              setDraft("");
            }}
          >
            Discard changes
          </button>
        )}
      </div>
    </section>
  );
}

function SettingsPage() {
  return (
    <PagePlaceholder
      eyebrow="Settings"
      title="Fine-tune everything"
      description="Your interests power Duo matching. Audio, notification and privacy controls are coming next."
    >
      <InterestsEditor />
    </PagePlaceholder>
  );
}
