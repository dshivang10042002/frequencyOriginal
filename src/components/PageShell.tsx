import type { ReactNode } from "react";

import { Reveal } from "@/components/Reveal";

/** Page frame for content pages: the same hero as every other page, then free-form sections below it. */
export function PageShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <>
      <section className="grain bg-hero-glow relative">
        <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative mx-auto w-full max-w-5xl px-5 pb-16 pt-24 sm:px-8 sm:pb-20 sm:pt-32">
          <Reveal>
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="mt-5 max-w-3xl font-serif text-4xl leading-[1.08] tracking-tight sm:text-5xl">
              {title}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground">
              {description}
            </p>
          </Reveal>
        </div>
      </section>
      {children}
    </>
  );
}
