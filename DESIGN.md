---
name: ACM Student Chapter — UET New Campus
description: Dark ACM-Branded Ochi Editorial Chapter Platform, Membership Recruitment Hub, and Isolated Gamathon 4.0 Game Night Arena.
colors:
  ochi-bg: "#111111"
  ochi-surface: "#181818"
  ochi-subtle: "#212121"
  ochi-ink: "#f1f1f1"
  ochi-muted: "#a3a3a3"
  acm-prism-plum: "#1b0e2a"
  acm-signal-orange: "#ff6b1a"
  acm-violet: "#9a46ff"
  acm-cobalt: "#1850cd"
  gamathon-indigo: "#24196b"
  gamathon-electric-pink: "#ff2e88"
  gamathon-sunset-peach: "#ffc2a9"
  free-ink: "#34d399"
  error-ink: "#fca5a5"
typography:
  display:
    fontFamily: "FoundersGrotesk, Arial Narrow, sans-serif"
    fontSize: "9.375rem"
    fontWeight: 600
    lineHeight: 0.75
  gamathonDisplay:
    fontFamily: "Climate Crisis, Impact, sans-serif"
    fontSize: "7.25rem"
    fontWeight: 400
    lineHeight: 0.9
  body:
    fontFamily: "NeueMontreal, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.44
  data:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    fontFeature: "tnum"
---

# Design System: ACM Student Chapter — UET New Campus

## Chapter Site (Dark ACM Ochi System)
- **Theme Colors from the Official ACM Chevron Logo:** `#111111` ground, `#181818` surface, `#F1F1F1` ink, **Prism Plum (`#1B0E2A`)** logo ground, marquee & crest cards, and **ACM Signal Orange (`#FF6B1A`)** manifesto, CTA pills, and accent highlights.
- **Pure SVG Logo (`<AcmLogo />`):** Self-contained vector SVG component (`src/components/acm-logo.tsx`) derived directly from the chapter master vector with unique `useId()` linear gradient stops (`#F95700 -> #C45758 -> #9A46FF -> #4B50C2 -> #1850CD`).
- **Auto-Playing Showcase & Eyes:** Landing showcase reel (`OchiEyesStage`) auto-cycles across chapter event photography on load alongside cursor-tracking `Eyes`.
- **Join Society (`/join`) & Email Dispatch (`contact@acmuetnc.tech`):** Membership applications (`/api/join`) and inquiries (`/api/contact`) persist locally and dispatch SMTP emails to `contact@acmuetnc.tech` via Nodemailer (`src/lib/mailer.ts` + `.env.example`).

## Isolated Gamathon 4.0 Arena (`/gamathon` & `/gamathon/[slug]`)
- Hub follows the Gamathon 4.0 flex/standee art (banded `Climate Crisis` wordmark, square indigo grid, scalloped sticker, VR player, white URL footer) with the chapter site's motion and structure: full-width type, hairline countdown strip, velocity marquee, stacked rounded panels and `OchiButton` pills. Hub sections live in `src/components/gamathon/hub/`; `Pacifico` is only for the sticker.
