import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, LockKeyhole, Mail, Radio } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Reveal } from "@/components/Reveal";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Frequency Voice Channels" },
      {
        name: "description",
        content: "Sign in to Frequency with your email and password or your Google account.",
      },
      { property: "og:title", content: "Sign in — Frequency Voice Channels" },
      {
        property: "og:description",
        content: "Sign in with email or Google to find your people on Frequency.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

function friendlyError(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match.";
  if (m.includes("email not confirmed"))
    return "Confirm your email from the link we sent, then sign in.";
  if (m.includes("already registered"))
    return "An account already uses that email. Try signing in instead.";
  if (m.includes("password should be at least")) return "Choose a longer password and try again.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Too many attempts. Please wait a minute before trying again.";
  return message;
}

function LoginPage() {
  const navigate = useNavigate();
  const { session, profile, loading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (loading || !session) return;
    navigate({ to: profile?.username ? "/channel" : "/onboarding", replace: true });
  }, [loading, session, profile?.username, navigate]);

  async function submitEmail(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (err) throw err;
        if (!data.session) {
          setNotice(
            "Check your email for a confirmation link. Once confirmed, come back here to sign in.",
          );
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
      }
    } catch (err) {
      setError(
        friendlyError(err instanceof Error ? err.message : "Couldn't sign in. Please try again."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function signInWithGoogle() {
    setError(null);
    setNotice(null);
    setGoogleLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) throw result.error;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Google sign-in couldn't be started. Try again.",
      );
      setGoogleLoading(false);
    }
  }

  return (
    <section className="grain bg-hero-glow relative">
      <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative mx-auto w-full max-w-md px-5 py-20 sm:py-28">
        <Reveal>
          <p className="eyebrow">Account</p>
          <h1 className="mt-5 font-serif text-4xl leading-[1.08] tracking-tight">
            {mode === "signin" ? "Tune in to your Frequency" : "Join the Frequency"}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Sign in with Google or your email. Create an account to claim your handle and join the
            conversation.
          </p>
        </Reveal>

        <Reveal delay={120}>
          <div className="card-premium mt-10 space-y-5 p-6 sm:p-7">
            <Button
              type="button"
              variant="quiet"
              className="w-full"
              onClick={() => void signInWithGoogle()}
              disabled={googleLoading || submitting}
            >
              {googleLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <span aria-hidden="true" className="font-semibold">
                  G
                </span>
              )}
              Continue with Google
            </Button>

            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              <span>or use email</span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <form className="space-y-4" onSubmit={(e) => void submitEmail(e)}>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="flex items-center gap-2 rounded-md border border-input bg-background px-3 focus-within:ring-1 focus-within:ring-ring">
                  <Mail className="size-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="flex items-center gap-2 rounded-md border border-input bg-background px-3 focus-within:ring-1 focus-within:ring-ring">
                  <LockKeyhole className="size-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                    minLength={6}
                    required
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              {notice && (
                <p role="status" className="text-sm text-primary">
                  {notice}
                </p>
              )}

              <Button
                type="submit"
                variant="hero"
                className="w-full"
                disabled={submitting || googleLoading}
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />{" "}
                    {mode === "signin" ? "Signing in…" : "Creating account…"}
                  </>
                ) : mode === "signin" ? (
                  "Sign in with email"
                ) : (
                  "Create account"
                )}
              </Button>
            </form>

            <div className="border-t border-border pt-4 text-center text-sm text-muted-foreground">
              {mode === "signin" ? "New to Frequency?" : "Already have an account?"}{" "}
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin");
                  setError(null);
                  setNotice(null);
                }}
              >
                {mode === "signin" ? "Create account" : "Sign in"}
              </Button>
            </div>

            <Button asChild type="button" variant="ghost" className="w-full">
              <Link to="/" hash="live">
                <Radio className="size-4" /> See what's on air
              </Link>
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
