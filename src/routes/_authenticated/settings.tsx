import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "@/components/PagePlaceholder";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Frequency" },
      {
        name: "description",
        content:
          "Control audio quality, notifications, privacy and safety preferences for your Frequency account.",
      },
      { property: "og:title", content: "Settings — Frequency" },
      {
        property: "og:description",
        content: "Audio, notification, privacy and safety preferences for your account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <PagePlaceholder
      eyebrow="Settings"
      title="Fine-tune everything"
      description="Audio quality, notifications, privacy controls and safety preferences will be configured here."
    />
  );
}
