import type { ReactNode } from "react";
import { Reveal } from "@/components/Reveal";

export function PagePlaceholder({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <section className="grain bg-hero-glow relative">
      <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative mx-auto w-full max-w-4xl px-5 py-24 sm:px-8 sm:py-32">
        <Reveal>
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-5 font-serif text-4xl leading-[1.08] tracking-tight sm:text-5xl">
            {title}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
            {description}
          </p>
        </Reveal>

        <Reveal delay={120}>
          <div className="mt-12 rounded-2xl border border-border/70 bg-card/60 p-8 shadow-elegant backdrop-blur-sm">
            {children ?? (
              <div className="flex flex-col items-start gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 px-3 py-1 text-xs text-primary">
                  <span className="size-1.5 rounded-full bg-primary" />
                  Coming in the next phase
                </span>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  This screen is reserved. The design system, typography, and spacing are already in
                  place, so the functionality drops straight in.
                </p>
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
