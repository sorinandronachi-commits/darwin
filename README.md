# DARWIN

**An AI agent team that runs the business side of an independent artist's career.**

Built for the HackStage hackathon, December 2026. Team captain: Sorin Andronachi, Chișinău.

- Live app: https://darwin.lamp.md (open demo, no sign-in, sample data)
- Presentation: [DARWIN-presentation.pdf](DARWIN-presentation.pdf)
- Demo video: [demo/darwin-demo.mp4](demo/darwin-demo.mp4), recorded before the last features were added (cover art, gigs, calendar, new menu)
- How we worked with AI: [docs/AI-conversation-history.md](docs/AI-conversation-history.md)

## The problem

An independent artist has a second job nobody taught them: releases, short clips, cover art, gigs and unpaid fees, brand deals, fans. The information is scattered across apps, the advice is generic and a real team is expensive.

## The team

| Agent | What it does |
| --- | --- |
| Fans | Collects comments and videos about the artist and shows what people like and dislike |
| Content | Turns a song into a cover, vertical clips and a promo pack |
| Brands | Suggests partners with a fit score, checks offers, drafts the email |
| Analysis | Compares the artist with others and says what to change |
| Manager | The boss: reviews the other agents, plans the week, raises alerts |

## What is in the app

- **Today**: the next 7 days, money still to collect, the next release step, alerts
- **Calendar**: any kind of entry, weekly repeat, clash warning, export to `.ics`
- **Create**: cover art in the artist's style, vertical clips cut in the browser with a different hook line on each
- **Money**: gigs with payment status, brand partners, offer checks
- **Grow**: a release plan of 14 dated steps, comparison with other artists, collaborations
- **Fans**: who already posts about the artist, comment themes, reports, optional reply drafts that the artist approves

The interface is in Romanian.

## Honest status

- Works today: YouTube collection and comparison, calendar, gigs, release plan, cover generation, clips from a video file.
- Sample data: gigs and calendar entries marked `Exemplu`.
- Switched off in the live demo to control cost: the Claude API features (analysis, plans, brand research, drafts).
- Not connected yet: Instagram, TikTok, Spotify, Telegram.

The demo uses public YouTube data about Albert NBN. The artist is not affiliated with this project and has not endorsed it.

## How it is built

```
Web app (plain JavaScript, one HTML file, Cloudflare Worker)
   |
   +-- Supabase Edge Functions: darwin, radar, concerte
   |      +-- Postgres (row level security, hourly job with pg_cron)
   |      +-- YouTube Data API
   |      +-- Claude API (on/off switch, daily spending limit)
   |
   +-- Cloudflare Worker darwin-coperte (Workers AI: FLUX.2 klein, m2m100)
```

| Folder | Content |
| --- | --- |
| `web/` | Front end; `build.py` inlines everything into one `darwin.html` |
| `supabase/functions/` | The three edge functions |
| `supabase/migrations/` | Database schema and scheduled jobs |
| `worker/` | Cover generation worker |
| `demo/` | Demo video |

## Running your own copy

1. Create a Supabase project and apply the files in `supabase/migrations/` in order.
2. Deploy the functions `darwin`, `radar` and `concerte` without JWT verification.
3. Set the function secrets: `YOUTUBE_API_KEY`, and optionally `ANTHROPIC_API_KEY`, `DAILY_LIMIT_USD`, `TELEGRAM_BOT_TOKEN`.
4. Deploy `worker/coperte.js` as a Cloudflare Worker with a Workers AI binding named `AI`.
5. Replace the project URLs in `web/`, `worker/` and the cron migrations with yours.
6. Run `python3 web/build.py` and host the resulting `darwin.html`.

No keys or passwords are stored in this repository. The demo has no sign-in: add authentication before using it with real data.

## Pe scurt, în română

DARWIN este o echipă de agenți AI pentru artiști independenți: calendar, coperte, clipuri, concerte și bani, plan de lansare, fani și branduri, într-un singur loc.
