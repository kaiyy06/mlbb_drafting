# MLBB Tournament Draft

A draft overlay for Mobile Legends: Bang Bang streams. The streamer runs the ban and pick phase from an
admin panel, and a stream overlay shows it live. The overlay can run in a Chrome tab or as an OBS browser
source. The draft follows the in-game **tournament lobby**, where bans and picks happen one at a time.

## Draft order

10 bans, as published in Moonton's *MLBB Organizer's Guideline* (Blue is the first-pick side):

| Steps | Action | Order |
|---|---|---|
| 1–6 | Ban | Blue, Red, Blue, Red, Blue, Red |
| 7–12 | Pick | Blue, Red, Blue, Red, Blue, Red |
| 13–16 | Ban | Red, Blue, Red, Blue |
| 17–20 | Pick | Red, Blue, Red, Blue |

- **Timers:** 50 seconds per ban or pick by default (30 is optional). Each locked hero is shown for
  2 seconds, and the last pick is followed by 30 seconds of preparation for trading heroes.
- **6 bans:** the room can use 6 bans (3 per team) instead. The guideline gives no table for this format,
  so it uses the same order without steps 13–16.
- **Pick order:** a snake order (1‑2‑2‑1) is available in setup in case the live lobby differs from the
  published table.

## Project layout

| Path | What it is |
|---|---|
| `packages/engine` | Pure TypeScript state machine for the draft: sequences, timers, undo, trading. No dependencies. |
| `packages/heroes` | Hero roster (ids, names, roles). Check it against the game after each patch. |
| `apps/server` | Node HTTP + WebSocket server. It owns each room's draft and clock and broadcasts changes. |
| `apps/web` | Vite + React app: home page, admin panel (`/admin/:room`) and overlay (`/overlay/:room`). |

## Running locally

You need Node.js 22.12 or newer.

```sh
npm install
npm run dev        # server on :8787, web app on http://localhost:5173
```

1. Open http://localhost:5173 and click **Create draft room**. The admin page that opens holds the room's
   admin key, and **Copy admin link** gives you a link that reopens it.
2. Click **Copy overlay link** and add it to OBS as a *Browser Source*, or open it in a Chrome window and
   capture that window. The overlay background is transparent.
3. Set the team names and timer, then click **Start draft**.

Other scripts:

```sh
npm test           # unit tests for the engine, hero roster and server
npm run typecheck  # TypeScript checks for every workspace
npm run build      # production builds of the server and web app
```

## Stream overlay

The overlay (`/overlay/:room`) is a broadcast draft bar laid out for a 1920×1080 frame. Everything
around the bar is transparent, so it can sit over the camera feed. In OBS, add it as a *Browser Source*
with width 1920 and height 1080.

It shows each team's coach, bans, picks with player names, and the map, event, stage, match and game.
After the admin records each game's winner, the pick cards also show the hero's pick, ban and win-rate
counts for the series.

### 3D layer

When a hero is picked, its 3D model turns in on the pick card. Particles drift across the bar. Choose
the effect level in the overlay URL:

| URL | Effects | Cost |
|---|---|---|
| `/overlay/ROOM` | Hero models and particles | The particles redraw at 30 fps |
| `/overlay/ROOM?fx=lite` | Hero models only | The GPU is idle between picks |
| `/overlay/ROOM?fx=off` | No WebGL | 2D only |

Three.js is downloaded only by the overlay, and only when effects are on. All models share one WebGL
canvas, and frames are drawn only while something moves.

### Hero art

**The repository does not include hero models or portraits.** Mobile Legends heroes belong to Moonton,
and most free models online are ripped from the game. Each streamer supplies their own files in
`apps/web/public/assets/`; see [apps/web/public/assets/README.md](apps/web/public/assets/README.md).
Without them, the overlay shows hero names, initials and team marks.
