import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { LogOut, Menu, Radio, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth, useAvatarUrl } from "@/hooks/useAuth";
import { useConversations } from "@/hooks/useConversations";
import { useFriends } from "@/hooks/useFriends";

const nav = [
  { to: "/discover", label: "Discover" },
  { to: "/duo", label: "Duo" },
  { to: "/world", label: "World" },
  { to: "/channel", label: "Channel" },
  { to: "/friends", label: "Friends" },
  { to: "/messages", label: "Messages" },
  { to: "/profile", label: "Profile" },
  { to: "/settings", label: "Settings" },
] as const;

/** Small count bubble on a nav item (unread messages, pending friend requests). */
function NavBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground"
      aria-label={`${count} new`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { session, profile, loading, signOut } = useAuth();
  const avatarUrl = useAvatarUrl(profile?.avatar_url);
  const signedIn = !!session;
  const userId = session?.user?.id ?? null;
  const { totalUnread } = useConversations(userId);
  const { incoming } = useFriends(userId);
  const badgeFor = (to: string) =>
    to === "/messages" ? totalUnread : to === "/friends" ? incoming.length : 0;

  const initial = (profile?.display_name ?? profile?.username ?? "F").charAt(0).toUpperCase();

  const account = (
    <Link
      to="/profile"
      onClick={() => setOpen(false)}
      className="flex items-center gap-2 rounded-full border border-border/70 py-1 pl-1 pr-3 transition-colors hover:border-primary/50"
    >
      <span className="dial-stage flex size-7 items-center justify-center overflow-hidden rounded-full text-xs text-primary">
        {avatarUrl ? <img src={avatarUrl} alt="" className="size-full object-cover" /> : initial}
      </span>
      <span className="max-w-28 truncate text-xs text-muted-foreground">
        {profile?.username ? `@${profile.username}` : "Account"}
      </span>
    </Link>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link to="/" className="group flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <span className="flex size-8 items-center justify-center rounded-full border border-primary/40 text-primary transition-colors group-hover:border-primary">
            <Radio className="size-4" />
          </span>
          <span className="font-serif text-lg tracking-tight">Frequency</span>
        </Link>

        <nav className="hidden items-center gap-5 lg:flex">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "text-foreground" }}
            >
              {item.label}
              <NavBadge count={badgeFor(item.to)} />
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <ThemeToggle />
          {loading ? (
            <span className="h-9 w-28 animate-pulse rounded-md bg-muted/60" />
          ) : signedIn ? (
            <>
              {account}
              <Button
                variant="quiet"
                size="sm"
                onClick={() => void signOut()}
                aria-label="Sign out"
              >
                <LogOut className="size-4" />
              </Button>
            </>
          ) : (
            <Button asChild variant="hero" size="sm">
              <Link to="/login">Join the Frequency</Link>
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
            className="flex size-9 items-center justify-center rounded-md border border-border text-foreground"
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="max-h-[calc(100dvh-4.1rem)] overflow-y-auto overscroll-contain border-t border-border/60 bg-background/95 px-5 pb-6 pt-4 lg:hidden">
          <nav className="flex flex-col gap-4">
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "text-foreground" }}
              >
                {item.label}
                <NavBadge count={badgeFor(item.to)} />
              </Link>
            ))}
            {signedIn ? (
              <div className="mt-2 flex items-center justify-between gap-3">
                {account}
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() => {
                    setOpen(false);
                    void signOut();
                  }}
                >
                  <LogOut className="size-4" /> Sign out
                </Button>
              </div>
            ) : (
              <Button asChild variant="hero" className="mt-2">
                <Link to="/login" onClick={() => setOpen(false)}>
                  Join the Frequency
                </Link>
              </Button>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
