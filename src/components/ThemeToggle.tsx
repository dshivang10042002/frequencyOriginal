import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = "dark" | "light";
const STORAGE_KEY = "frequency-theme";

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
}

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY) as Theme | null;
    const initial: Theme = stored === "light" || stored === "dark" ? stored : "dark";
    setTheme(initial);
    applyTheme(initial);
    setReady(true);
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  };

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={!isDark}
      title={isDark ? "Light mode" : "Dark mode"}
      className={cn(
        "relative inline-flex h-9 w-[4.25rem] shrink-0 items-center rounded-full border border-border/80 bg-surface/60 px-1 transition-colors duration-300 hover:border-primary/50",
        className,
      )}
    >
      <span
        className={cn(
          "absolute left-1 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-glow transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          ready && !isDark ? "translate-x-[2.1rem]" : "translate-x-0",
        )}
      >
        {isDark ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
      </span>
      <span className="pointer-events-none flex w-full items-center justify-between px-1.5 text-muted-foreground">
        <Moon className={cn("size-3.5", isDark && "opacity-0")} aria-hidden="true" />
        <Sun className={cn("size-3.5", !isDark && "opacity-0")} aria-hidden="true" />
      </span>
    </button>
  );
}
