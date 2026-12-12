# ACM UET NC Website

Website for the ACM Student Chapter at UET New Campus (KSK). One Next.js app serves two sites:

- **Chapter site** at [acmuetnc.tech](https://acmuetnc.tech): home, events, hierarchy, gallery, logo and brand kit, join, contact and an admin panel.
- **Gamathon 4.0** at [gamathon.acmuetnc.tech](https://gamathon.acmuetnc.tech): the game night hub, per-game registration, pass status lookup and a verified player photo frame.

## Stack

- Next.js 16 (App Router) with React 19 and the React Compiler
- Tailwind CSS 4, framer-motion, GSAP, Locomotive Scroll, three.js
- Supabase for the database and storage
- Resend for transactional email
- TypeScript, ESLint, pnpm

Next.js 16 has breaking changes from earlier versions. Read the guides in `node_modules/next/dist/docs/` before changing routing or data-fetching code (see `AGENTS.md`).

## Getting started

```bash
pnpm install
cp .env.example .env.local   # then fill in the values below
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). To test the Gamathon subdomain locally, open `http://gamathon.localhost:3000`.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (`sb_publishable_...`) |
| `SUPABASE_SECRET_KEY` | Supabase secret key (`sb_secret_...`). Server only, never prefix with `NEXT_PUBLIC_` |
| `RESEND_API_KEY` | Resend API key |
| `RESEND_FROM_EMAIL` | Sender address. Use a verified `acmuetnc.tech` address in production |
| `CHAPTER_PRESIDENT_EMAIL` | Notified on every successful event registration |
| `SITE_URL` | Public origin used in the Verify and Decline links in emails. Defaults to `https://acmuetnc.tech` in production |

### Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Run ESLint |
| `pnpm email:preview` | Render the email templates for preview |

## Project structure

```
src/
  app/
    gamathon/          Hub, [slug] registration pages, status lookup
    admin/             Admin panel (sections are dynamic path segments)
    api/               registrations, admin, contact and join routes
    events, hierarchy, gallery, logo, join, contact, status
  components/
    ochi/              Chapter site design system (navbar, hero, buttons, motion)
    gamathon/          Gamathon hub, registration form, pass status, photo frame
  data/                Events, hierarchy, gallery, contact and brand data
  lib/                 Supabase clients, mailer, registration emails,
                       domain helpers, Gamathon config
  proxy.ts             Host-based routing between the two sites
supabase/migrations/   Database schema
public/                Static assets, including public/gamathon/
```

## How the two sites work

`src/proxy.ts` looks at the request host. On `gamathon.acmuetnc.tech` the `/gamathon` prefix is dropped, so `/gamathon/tekken-7` is served as `/tekken-7`, and chapter routes such as `/events` or `/admin` redirect back to `acmuetnc.tech`. On localhost and preview deployments both sites are reachable under their normal paths. Host and URL helpers live in `src/lib/domains.ts`.

## Gamathon registration flow

1. A player picks a game on the hub and fills in the registration form at `/gamathon/[slug]`. Team games collect a squad roster, and paid games collect a payment screenshot.
2. The form submits to `/api/registrations`, which stores the registration, issues a pass serial (for example `GM26-A1B2C3`) and sends confirmation emails.
3. A chapter manager gets an email with Verify and Decline links, handled by `/api/registrations/review`. Admins can also review from the admin panel.
4. The player looks up their serial on `/gamathon/status`. Verified players can print or download their pass and unlock the photo frame.

Dates, prizes, games, fees, payment details and stalls come from the Gamathon settings in the admin panel, not from code.

## Design

`DESIGN.md` is the source of truth for the visual system.

- **Chapter site:** dark ACM-branded "Ochi" editorial system.
- **Gamathon 4.0:** follows the event's flex and standee artwork. It uses the banded Climate Crisis wordmark, an indigo grid, the scalloped Free Entry sticker, the VR player art and a white footer with the site URL, combined with the chapter site's motion and layout.

## Database

Schema changes live in `supabase/migrations/`. Apply them with the Supabase CLI against your project. The initial migration creates the core tables, and the Gamathon migration adds the config and asset storage.

## Deployment

Deployed on Vercel. Set the environment variables above in the Vercel project, and point both `acmuetnc.tech` and `gamathon.acmuetnc.tech` at the same deployment.

## Credits

Designed and built by [Abdul Rahman](https://abdxdev.vercel.app).
