# sbp-dls-kits — DLS Kits Studio

Kits for **Dream League Soccer (DLS)**: a small kit studio that draws 512 × 512 shirt, shorts and socks
textures on canvas, lets you tweak colours/patterns/sponsor/number, exports them as PNGs and saves custom
kits to share.

> Unofficial fan-made tool, not affiliated with First Touch Games.

## Features

- **Gallery** of 12 preset kits plus kits saved by anyone using the site.
- **Designer** with live shirt/shorts/socks preview:
  - 11 patterns: solid, vertical stripes, pinstripes, hoops, sash, halves, quarters, checks, gradient,
    diagonal stripes, shoulder yoke.
  - Primary / secondary / accent palettes, independent sleeve, collar/trim, shorts and socks colour slots.
  - Team name, sponsor text and squad number rendered with automatic contrast.
- **PNG export** at 512 × 512 (the texture size DLS uses for custom kits), one file per part.
- **Saved kits API** (`POST /api/kits`) with share links (`/?kit=<id>`).

## Stack

- Client: React + TypeScript + Vite (`src/`), canvas renderer in `src/kit/render.ts`.
- Server: Express (`server/index.js`) serves `dist/` and the kit API on `HOST`/`PORT` (default `0.0.0.0:3000`).
- Storage: JSON file (`data/kits.json`, override with `KITS_DATA_FILE`); falls back to in-memory if unwritable.

## Scripts

```bash
npm install
npm run dev      # Vite dev server on :5173, proxies /api to :3000 (run `npm start` alongside)
npm run build    # typecheck + build client into dist/
npm start        # serve dist/ + API on :3000
npm test         # node:test API and static-serving checks
```

## API

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/health` | Service status, kit count and storage mode |
| GET | `/api/kits` | List saved kits (newest first) |
| GET | `/api/kits/:id` | Fetch one kit |
| POST | `/api/kits` | Create a kit, or update when `id` matches an existing kit |
| DELETE | `/api/kits/:id` | Delete a kit |

Kit payload:

```json
{
  "name": "Test Stripes",
  "team": "Test FC",
  "sponsor": "APPJET",
  "number": "10",
  "pattern": "stripes",
  "primary": "#112233",
  "secondary": "#ffffff",
  "accent": "#ffcc00",
  "sleeveMode": "accent",
  "collarMode": "secondary",
  "shortsMode": "primary",
  "socksMode": "primary"
}
```

## Deploy

The Dockerfile builds the client and runs the Express server. No environment variables are required;
`PORT` is provided by the platform. On ephemeral hosting, saved kits live for the lifetime of the
container — use a persistent disk or database for durable storage.
