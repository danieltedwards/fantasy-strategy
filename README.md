# Oathbound

A choose-your-path medieval fantasy chronicle and war for the isle of Hallowmere.
Rise from a squire to a knight, and from a knight to a lord, then fight for the island.

**Volume I** (Acts I and II, about 1–2 hours) is playable now. See [docs/DESIGN.md](docs/DESIGN.md) for the full game plan.

## Play
Open `index.html` in a browser. There's no build step and nothing to install. It works on a phone,
and progress saves in the browser after every page.

To host it, turn on **GitHub Pages** for this repository (Settings → Pages → deploy from the branch root).

## Single-file build
```
node scripts/build.mjs             # dist/oathbound.html: one self-contained file
node scripts/build.mjs --fragment  # the same, without the <html>/<head> wrapper
```

## Code map
| File | What it holds |
|---|---|
| `js/map.js` | The island: houses, regions, territories, coastline and borders (seeded Voronoi) |
| `js/engine.js` | State, saves, scenes, stat checks, and the cross-playthrough chronicle |
| `js/story-act1.js` | Act I: The Squire |
| `js/story-act2.js` | Act II opening and the Volume I endings |
| `js/events.js` | Season story cards for the war |
| `js/duel.js` | Single combat: Strike, Guard, Feint, tells |
| `js/joust.js` | The lists: aim and timing |
| `js/campaign.js` | War rules: orders, battles, rival-house AI |
| `js/ui.js` | All rendering: pages, duel, joust, war map, overlays |
| `js/glyphs.js` | The ink miniatures |
| `css/style.css` | The manuscript look (light "vellum" and dark "candlelight" themes) |

## Writing new story
Scenes are plain objects registered with `OB.S(id, { chapter, art, text, choices })`. `text` can be a
function of the state, so a page can change with earlier choices. Choices can carry `fx` (effects), `check`
(a stat roll with `onPass`/`onFail`), `log` (a line in the player's chronicle), `show` (hide unless) and `go`.
