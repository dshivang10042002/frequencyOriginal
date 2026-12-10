import { createFileRoute } from "@tanstack/react-router";
import { LogOut, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PagePlaceholder } from "@/components/PagePlaceholder";
import { useAuth, useAvatarUrl } from "@/hooks/useAuth";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Your Profile — Frequency" },
      {
        name: "description",
        content:
          "Your Frequency profile: display name, username, and the channels you call home.",
      },
      { property: "og:title", content: "Your Profile — Frequency" },
      {
        property: "og:description",
        content: "Your display name, username and your home channels.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, profile, signOut } = useAuth();
  const avatarUrl = useAvatarUrl(profile?.avatar_url);

  return (
    <PagePlaceholder
      eyebrow="Profile"
      title="Your voice, your identity"
      description="Your handle, photo and home channels live here."
    >
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <div className="dial-stage flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full">
            {avatarUrl ? (
              <img src={avatarUrl} alt={profile?.display_name ?? "Profile photo"} className="size-full object-cover" />
            ) : (
              <span className="font-serif text-xl text-primary">
                {(profile?.display_name ?? "F").charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div>
            <p className="font-serif text-2xl tracking-tight">
              {profile?.display_name ?? "Frequency listener"}
            </p>
            <p className="text-sm text-muted-foreground">@{profile?.username ?? "—"}</p>
            <p className="mt-1 text-xs text-muted-foreground">{user?.phone ? `+${user.phone}` : ""}</p>
          </div>
        </div>

        {profile?.is_verified && (
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/30 px-3 py-1 text-xs text-primary">
            <ShieldCheck className="size-3" /> Phone verified
          </span>
        )}

        <Button variant="quiet" className="w-fit" onClick={() => void signOut()}>
          <LogOut className="size-4" /> Sign out
        </Button>
      </div>
    </PagePlaceholder>
  );
}
