// Free Unsplash License photos. For production, save them to public/scenes and change `photo`.
const PHOTOS = {
  study: "1560976813-060185623241",
  chill: "1444627127335-900f8d0a77ab",
  night: "1758261785784-4d361922628a",
  gaming: "1691580438246-a6e5cb35ca05",
  music: "1768053921689-1bc09db904c9",
};

export const photoUrl = (type: string, width = 1920) =>
  `https://images.unsplash.com/photo-${PHOTOS[type as keyof typeof PHOTOS] ?? PHOTOS.chill}?auto=format&fit=crop&q=80&w=${width}`;

export function Scene({ type }: { type: keyof typeof PHOTOS }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <style>{`@keyframes amb-zoom{to{transform:scale(1.08)}}
        .amb-photo{animation:amb-zoom 30s ease-in-out infinite alternate}
        @media (prefers-reduced-motion:reduce){.amb-photo{animation:none}}`}</style>
      <img src={photoUrl(type)} alt="" className="amb-photo size-full object-cover" onError={(e) => (e.currentTarget.hidden = true)} />
      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/10 to-black/80" />
    </div>
  );
}
