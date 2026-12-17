import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, LockKeyhole, Radio, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { LANGUAGES, TOPICS } from "@/lib/channels";

export const Route = createFileRoute("/_authenticated/create-channel")({
  head: () => ({
    meta: [
      { title: "Create a Channel — Frequency" },
      {
        name: "description",
        content: "Create a live voice channel and invite people with its unique frequency code.",
      },
      { property: "og:title", content: "Create a Channel — Frequency" },
      {
        property: "og:description",
        content: "Open a live voice channel and invite people with its frequency code.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CreateChannelPage,
});

function CreateChannelPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [topic, setTopic] = useState("none");
  const [language, setLanguage] = useState("hinglish");
  const [isPrivate, setIsPrivate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createChannel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const userId = user?.id;
    if (!userId) {
      setError("Your sign-in has expired. Sign in again to create a channel.");
      return;
    }
    const cleanName = name.trim();
    if (cleanName.length < 3) {
      setError("Give your channel a name with at least 3 characters.");
      return;
    }

    setSaving(true);
    const { data, error: insertError } = await supabase
      .from("channels")
      .insert({
        name: cleanName,
        description: description.trim() || null,
        topic_tag: topic === "none" ? null : topic,
        language,
        is_private: isPrivate,
        created_by: userId,
      })
      .select("id, name, frequency_code")
      .single();
    setSaving(false);

    if (insertError || !data) {
      setError(insertError?.message ?? "Couldn't open this channel. Try again.");
      return;
    }

    toast.success(
      isPrivate ? (
        <span>
          Channel opened. Invite people with code <strong>{data.frequency_code}</strong>.
        </span>
      ) : (
        <span>
          You&apos;re on air at <strong>{data.frequency_code}</strong>. Your channel shows on the
          home page while people are in the room, and closes when everyone has left.
        </span>
      ),
      { duration: 9000 },
    );
    await navigate({ to: "/channel", search: { id: data.id } });
  }

  return (
    <section className="grain bg-hero-glow relative">
      <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative mx-auto w-full max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
        <p className="eyebrow">Open a new frequency</p>
        <h1 className="mt-5 font-serif text-4xl leading-tight tracking-tight sm:text-5xl">
          Start the conversation.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
          Name your room, choose what it's about, and bring your people together.
        </p>

        <form
          onSubmit={createChannel}
          className="card-premium mt-10 space-y-7 rounded-2xl p-6 sm:p-8"
        >
          <div className="space-y-2">
            <Label htmlFor="channel-name">Channel name</Label>
            <Input
              id="channel-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Mumbai match-day crew"
              minLength={3}
              maxLength={60}
              required
            />
            <p className="text-xs text-muted-foreground">{name.length}/60</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="channel-description">
              Description <span className="text-muted-foreground">· optional</span>
            </Label>
            <Textarea
              id="channel-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What's this room about?"
              maxLength={240}
              rows={3}
            />
            <p className="text-xs text-muted-foreground">{description.length}/240</p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="channel-topic">Topic</Label>
              <Select value={topic} onValueChange={setTopic}>
                <SelectTrigger id="channel-topic" aria-label="Topic">
                  <SelectValue placeholder="Choose a topic" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No topic</SelectItem>
                  {TOPICS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="channel-language">Language</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger id="channel-language" aria-label="Language">
                  <SelectValue placeholder="Choose a language" />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-5 border-t border-border/70 pt-6">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-primary/25 text-primary">
                {isPrivate ? <LockKeyhole className="size-4" /> : <Users className="size-4" />}
              </span>
              <div>
                <Label htmlFor="private-channel" className="cursor-pointer">
                  Private channel
                </Label>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {isPrivate
                    ? "Only people with your code can find this room."
                    : "Anyone signed in can browse and join."}
                </p>
              </div>
            </div>
            <Switch
              id="private-channel"
              checked={isPrivate}
              onCheckedChange={setIsPrivate}
              aria-label="Make this channel private"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button asChild variant="quiet">
              <Link to="/discover">Cancel</Link>
            </Button>
            <Button type="submit" variant="hero" disabled={saving || !name.trim()}>
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Opening…
                </>
              ) : (
                <>
                  <Radio className="size-4" /> Create channel
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
