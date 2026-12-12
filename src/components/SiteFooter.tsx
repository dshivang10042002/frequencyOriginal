import { Link } from "@tanstack/react-router";
import { Radio } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60 bg-background">
      <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xs">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-full border border-primary/40 text-primary">
                <Radio className="size-4" />
              </span>
              <span className="font-serif text-lg">Frequency</span>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Live voice, made for India. Press to speak, release to listen — one channel at a time.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            <div>
              <p className="eyebrow">Company</p>
              <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
                <li>
                  <Link to="/" hash="about" className="transition-colors hover:text-foreground">
                    About
                  </Link>
                </li>
                <li>
                  <Link to="/" hash="how" className="transition-colors hover:text-foreground">
                    How it works
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="eyebrow">Community</p>
              <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
                <li>
                  <Link to="/guidelines" className="transition-colors hover:text-foreground">
                    Community Guidelines
                  </Link>
                </li>
                <li>
                  <Link to="/discover" className="transition-colors hover:text-foreground">
                    Discover channels
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="eyebrow">Get in touch</p>
              <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
                <li>
                  <Link to="/contact" className="transition-colors hover:text-foreground">
                    Contact
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="transition-colors hover:text-foreground">
                    Sign in
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Frequency. Made in India.</p>
          <p className="tracking-[0.2em] uppercase">Push to talk · 88.7 FM</p>
        </div>
      </div>
    </footer>
  );
}
