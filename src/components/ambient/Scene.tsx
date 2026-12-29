// Free Unsplash License photos. For production, save them to public/scenes and change `photo`.
const PHOTOS = { study: "3w3FqbxG0nc", chill: "CN6XuY7sz_4", night: "1OVVWMOznMU", gaming: "cIc77ToUA6Y", music: "gKgL1WlE5KM" };
const photo = (id: string) => `https://unsplash.com/photos/${id}/download?force=true&w=1920`;

export function Scene({ type }: { type: keyof typeof PHOTOS }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <style>{`@keyframes amb-zoom{to{transform:scale(1.08)}}
        .amb-photo{animation:amb-zoom 30s ease-in-out infinite alternate}
        @media (prefers-reduced-motion:reduce){.amb-photo{animation:none}}`}</style>
      <img src={photo(PHOTOS[type])} alt="" className="amb-photo size-full object-cover" onError={(e) => (e.currentTarget.hidden = true)} />
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/25 to-black/75" />
    </div>
  );
}
