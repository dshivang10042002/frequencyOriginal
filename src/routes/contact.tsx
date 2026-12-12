import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

import { PagePlaceholder } from "@/components/PagePlaceholder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Frequency" },
      {
        name: "description",
        content:
          "Questions, feedback, bug reports or a problem to report? Send the Frequency team a message.",
      },
      { property: "og:title", content: "Contact — Frequency" },
      {
        property: "og:description",
        content: "Send the Frequency team a question, feedback or a report.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContactPage,
});

const TOPICS = [
  { value: "general", label: "General question" },
  { value: "report", label: "Report a user or channel" },
  { value: "bug", label: "Bug or technical problem" },
  { value: "feedback", label: "Feedback or an idea" },
  { value: "partnership", label: "Partnerships or press" },
] as const;

type TopicValue = (typeof TOPICS)[number]["value"];

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_MESSAGE = 2000;

type FieldErrors = Partial<Record<"name" | "email" | "message", string>>;

function ContactPage() {
  const { user, profile } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<TopicValue>("general");
  const [message, setMessage] = useState("");
  const [trap, setTrap] = useState(""); // honeypot: real people never see or fill this
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [formError, setFormError] = useState<string | null>(null);
  const prefilled = useRef(false);

  // Prefill once from the signed-in account (the user can change everything).
  useEffect(() => {
    if (prefilled.current || !user) return;
    prefilled.current = true;
    setName((n) => n || profile?.display_name || profile?.username || "");
    setEmail((e) => e || user.email || "");
  }, [user, profile]);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!name.trim()) next.name = "Please tell us your name.";
    else if (name.trim().length > 80) next.name = "Keep your name under 80 characters.";
    if (!EMAIL_RE.test(email.trim()) || email.trim().length > 254)
      next.email = "Enter a valid email so we can reply.";
    if (message.trim().length < 10) next.message = "Please write at least a couple of sentences.";
    else if (message.trim().length > MAX_MESSAGE)
      next.message = `Messages can be up to ${MAX_MESSAGE} characters.`;
    return next;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    setFormError(null);

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    if (trap) {
      setStatus("sent"); // a bot filled the hidden field: pretend it worked, send nothing
      return;
    }

    setStatus("sending");
    const { error } = await supabase.from("contact_messages").insert({
      name: name.trim(),
      email: email.trim(),
      topic,
      message: message.trim(),
    });

    if (error) {
      setStatus("idle");
      // P0001 = our friendly "slow down" messages from the database
      setFormError(
        error.code === "P0001"
          ? error.message
          : "Couldn't send your message. Check your connection and try again.",
      );
      return;
    }
    setStatus("sent");
  };

  const reset = () => {
    setMessage("");
    setTopic("general");
    setErrors({});
    setFormError(null);
    setStatus("idle");
  };

  return (
    <PagePlaceholder
      eyebrow="Get in touch"
      title="Talk to us, in text for once."
      description="Questions, feedback, a bug, or something to report. Send a message and it goes straight to the Frequency team."
    >
      {status === "sent" ? (
        <div className="flex flex-col items-start gap-5" role="status" aria-live="polite">
          <span className="inline-flex size-12 items-center justify-center rounded-full border border-primary/40 text-primary">
            <CheckCircle2 className="size-6" />
          </span>
          <div>
            <h2 className="font-serif text-2xl tracking-tight">Message sent</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Thanks{name.trim() ? `, ${name.trim().split(" ")[0]}` : ""}. We've got your message
              and will reply to {email.trim() || "your email"} if it needs an answer.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="quiet" onClick={reset}>
              Send another message
            </Button>
            <Button asChild variant="ghost">
              <Link to="/discover">Back to channels</Link>
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="contact-name">Your name</Label>
              <Input
                id="contact-name"
                value={name}
                maxLength={80}
                autoComplete="name"
                onChange={(e) => setName(e.target.value)}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "contact-name-error" : undefined}
              />
              {errors.name && (
                <p id="contact-name-error" className="text-xs text-red-500">
                  {errors.name}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-email">Email</Label>
              <Input
                id="contact-email"
                type="email"
                value={email}
                maxLength={254}
                autoComplete="email"
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "contact-email-error" : undefined}
              />
              {errors.email && (
                <p id="contact-email-error" className="text-xs text-red-500">
                  {errors.email}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="contact-topic">What's this about?</Label>
            <Select value={topic} onValueChange={(v) => setTopic(v as TopicValue)}>
              <SelectTrigger id="contact-topic" className="sm:max-w-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TOPICS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {topic === "report" && (
              <p className="text-xs text-muted-foreground">
                Please include the channel name or frequency code, and roughly when it happened. See
                our{" "}
                <Link to="/guidelines" className="text-primary underline underline-offset-4">
                  Community Guidelines
                </Link>
                .
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="contact-message">Message</Label>
            <Textarea
              id="contact-message"
              rows={6}
              value={message}
              maxLength={MAX_MESSAGE + 200}
              onChange={(e) => setMessage(e.target.value)}
              aria-invalid={!!errors.message}
              aria-describedby="contact-message-hint"
            />
            <div
              className="flex items-start justify-between gap-4 text-xs"
              id="contact-message-hint"
            >
              <p className={errors.message ? "text-red-500" : "text-muted-foreground"}>
                {errors.message ?? "The more detail, the faster we can help."}
              </p>
              <p
                className={
                  message.length > MAX_MESSAGE
                    ? "shrink-0 text-red-500"
                    : "shrink-0 text-muted-foreground"
                }
              >
                {message.length}/{MAX_MESSAGE}
              </p>
            </div>
          </div>

          {/* honeypot */}
          <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
            <label>
              Leave this field empty
              <input
                type="text"
                name="company_website"
                tabIndex={-1}
                autoComplete="off"
                value={trap}
                onChange={(e) => setTrap(e.target.value)}
              />
            </label>
          </div>

          {formError && (
            <p className="text-sm text-red-500" role="alert">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" variant="hero" size="lg" disabled={status === "sending"}>
              {status === "sending" && <Loader2 className="mr-2 size-4 animate-spin" />}
              {status === "sending" ? "Sending…" : "Send message"}
            </Button>
            <p className="text-xs text-muted-foreground">
              We only use your details to reply to you.
            </p>
          </div>
        </form>
      )}
    </PagePlaceholder>
  );
}
