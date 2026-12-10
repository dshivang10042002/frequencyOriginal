import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Reveal } from "@/components/Reveal";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { title: "Set up your handle — Frequency" },
      {
        name: "description",
        content:
          "Pick a display name, a unique username and an optional photo to finish setting up your Frequency account.",
      },
      { property: "og:title", content: "Set up your handle — Frequency" },
      {
        property: "og:description",
        content: "Pick a display name, username and photo to finish setting up.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OnboardingPage,
});

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

function OnboardingPage() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [status, setStatus] = useState<"idle" | "checking" | "free" | "taken" | "invalid">("idle");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile?.username) navigate({ to: "/channel", replace: true });
  }, [profile?.username, navigate]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const value = username.trim().toLowerCase();
    if (!value) {
      setStatus("idle");
      return;
    }
    if (!USERNAME_RE.test(value)) {
      setStatus("invalid");
      return;
    }
    setStatus("checking");
    const t = setTimeout(async () => {
      const { data, error: err } = await supabase.rpc("is_username_available", {
        _username: value,
      });
      if (err) {
        setStatus("idle");
        return;
      }
      setStatus(data ? "free" : "taken");
    }, 400);
    return () => clearTimeout(t);
  }, [username]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!user) return;
    if (!displayName.trim()) {
      setError("Add a display name so people know who's talking.");
      return;
    }
    if (status !== "free") {
      setError("Pick an available username (3–20 letters, numbers or underscore).");
      return;
    }

    setSaving(true);
    let avatarPath: string | null = null;

    if (file) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true });
      if (uploadError) {
        setSaving(false);
        setError(`Couldn't upload that photo: ${uploadError.message}`);
        return;
      }
      avatarPath = path;
    }

    const { error: err } = await supabase
      .from("profiles")
      .upsert({
        id: user.id,
        display_name: displayName.trim(),
        username: username.trim().toLowerCase(),
        avatar_url: avatarPath,
        is_verified: true,
        last_active_at: new Date().toISOString(),
      })
      .select()
      .single();

    setSaving(false);

    if (err) {
      setError(
        err.code === "23505" || err.message.includes("duplicate")
          ? "That username was just taken. Try another one."
          : err.message,
      );
      return;
    }

    await refreshProfile();
    navigate({ to: "/channel", replace: true });
  }

  return (
    <section className="grain bg-hero-glow relative">
      <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative mx-auto w-full max-w-md px-5 py-20 sm:py-28">
        <Reveal>
          <p className="eyebrow">Welcome</p>
          <h1 className="mt-5 font-serif text-4xl leading-[1.08] tracking-tight">
            Claim your handle
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            This is how the room will see you when you press to talk.
          </p>
        </Reveal>

        <Reveal delay={120}>
          <form onSubmit={save} className="card-premium mt-10 space-y-6 p-6 sm:p-7">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="dial-stage relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full"
                aria-label="Upload profile photo"
              >
                {previewUrl ? (
                  <img src={previewUrl} alt="" className="size-full object-cover" />
                ) : (
                  <Camera className="size-5 text-primary" />
                )}
              </button>
              <div className="text-xs text-muted-foreground">
                <p className="text-sm text-foreground">Profile photo</p>
                <p>Optional. Up to 5MB.</p>
                {file && (
                  <button
                    type="button"
                    onClick={() => setFile(null)}
                    className="mt-1 inline-flex items-center gap-1 text-primary"
                  >
                    <X className="size-3" /> Remove
                  </button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="displayName">Display name</Label>
              <Input
                id="displayName"
                value={displayName}
                maxLength={40}
                placeholder="Ananya S."
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <div className="flex items-center gap-2 rounded-md border border-input bg-background px-3 focus-within:ring-1 focus-within:ring-ring">
                <span className="text-sm text-muted-foreground">@</span>
                <Input
                  id="username"
                  value={username}
                  placeholder="ananya_mumbai"
                  onChange={(e) =>
                    setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20))
                  }
                  className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                />
                {status === "checking" && (
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                )}
                {status === "free" && <Check className="size-4 text-primary" />}
                {(status === "taken" || status === "invalid") && (
                  <X className="size-4 text-destructive" />
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {status === "taken"
                  ? "That handle is taken."
                  : status === "invalid"
                    ? "3–20 characters: lowercase letters, numbers, underscore."
                    : status === "free"
                      ? "Available."
                      : "3–20 characters: lowercase letters, numbers, underscore."}
              </p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <Button type="submit" variant="hero" className="w-full" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Saving…
                </>
              ) : (
                "Enter Frequency"
              )}
            </Button>
          </form>
        </Reveal>
      </div>
    </section>
  );
}
