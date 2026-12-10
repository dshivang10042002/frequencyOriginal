# Frequency Connect

Create a production-grade web app called "Frequency" (working name) — an Indian push-to-talk voice chat platform, similar to "Walkie Talkie - All Talk" but built for Indian users, with a premium, high-end visual identity (think a boutique audio/tech brand, not a generic app template).

Tech foundation:

- React + TypeScript + Tailwind CSS

- Supabase for auth, database, and realtime (connect Supabase integration)

- Mobile-first responsive design, since most Indian users will access via phone browsers

Typography & visual system (apply globally, this sets the tone for the whole app):

- Headings: "Playfair Display" (serif, premium editorial feel) for hero text, page titles, and section headers

- Body/UI text: a clean modern sans-serif that pairs well with Playfair Display — use "Inter" or "Manrope" for body copy, buttons, and UI labels

- Import both fonts via Google Fonts and set them up properly in the Tailwind config as font-serif (Playfair Display) and font-sans (Inter/Manrope) — don't just link the font, wire it into the design tokens

- Dark, moody base theme (deep charcoal/near-black background) with a single refined accent color (pick a premium tone — e.g. warm amber/gold or deep emerald — avoid generic app-blue/purple gradients)

- Generous whitespace, subtle grain/noise texture or soft radial gradients in the background rather than flat color, subtle micro-animations on hover/scroll (fade-ins, gentle scale) — the goal is the app should feel closer to a premium audio brand's website than a typical SaaS dashboard

- Radio/walkie-talkie motifs (frequency dials, waveform lines, subtle scan-line textures) should be used sparingly as refined accents, not cartoonish or kitschy

Build the Landing Page first and in full detail, since this sets the visual bar for every later phase:

- Hero section: large Playfair Display headline (something evocative about voice/connection/frequency — you write compelling copy), a short sub-headline in the sans-serif body font, and a clear primary CTA button ("Get Started" / "Join the Frequency")

- A subtle animated or static visual centerpiece (e.g. an abstract waveform, tuning dial, or frequency visualization) near the hero — can be CSS/SVG, no need for real audio yet

- A "How it works" section (3-4 steps: create/join a channel, push to talk, connect with people) with clean iconography

- A features highlight section (voice channels, language-based rooms, safety-first design) — teaser copy only, no live data needed yet

- A footer with basic links (About, Community Guidelines placeholder, Contact)

- Fully responsive — the landing page must look premium on mobile too, not just desktop

Also set up routing (empty placeholders for now, styled with the same premium theme) for: Login/Signup, Home/Discover, Channel Room, Profile, Settings — these don't need full content yet, but should inherit the fonts, colors, and spacing system from the landing page so the whole app feels visually consistent from the start.

Do not implement backend features yet — this phase is the project shell, the full landing page, navigation, and the visual/typography design system. Confirm the landing page looks premium and the theme is consistently applied before I move to the next phase.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/208fbc7d-c98b-49ff-a948-97b43e390fac).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
