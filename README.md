# Oathbound

A medieval fantasy action game for the browser. You play a squire on the isle of Hallowmere and fight your way up to king. You fight in real time, take territory banner by banner, and end the game by slaying the Hollow Wyrm.

**Play:** https://danieltedwards.github.io/fantasy-strategy/

## How it plays
- **You're the knight on screen.** Walk the whole island in 3D, seen from above. Swing in 3-hit combos, block (with a perfect-timing parry), dodge-roll and sprint.
- **Enemies telegraph their attacks.** A red mark appears under them before they strike. You'll face bandits, soldiers, spearmen, archers, captains, castle champions, and the Wyrm.
- **Live conquest.** Every territory has a stronghold and a banner. Beat the guards, stand in the ring at the banner, and the land is yours. Rival houses raise men and march real war bands down the roads to take land, from each other and from you. You can meet those war bands and break them.
- **You grow.** Levels, and ranks from Squire to Knight, Lord, Warlord and King. Recruit men-at-arms who follow you into battle. At your banners you can upgrade your sword, armour, shield and boots, reinforce your garrisons, and strengthen your walls.
- **A beginning and an end.** Short quests with one-line choices: training, the bandit ambush, the tourney melee, and the poisoned king, where you choose your house. Then come your holding, the great castles, ruling the island, and the final boss.
- **Replay.** Your house changes your holding, your allies, your enemies and your war.

## Controls
Phones and tablets play in **landscape**.

| | Keyboard / mouse | Touch |
|---|---|---|
| Move | WASD / arrows | Stick |
| Attack (tap again for a combo) | J / left click | ⚔ (🏹 with the bow) |
| Block (time it to parry) | K / right click (hold) | 🛡 (hold) |
| Dodge roll | Space | ↻ |
| Sprint | Shift | |
| Turn the camera 360° | Q / E, or middle-drag | Two-finger twist |
| Zoom | Mouse wheel | Pinch |
| Switch weapon | 1–5 or R | Weapon button |
| Character and attributes | C | 👤 |
| Talk / muster at your banner | F | Use |
| Map (tap a banner to ride there) | M | 🗺 |
| Pause | Esc | ⏸ |

## Weapons and attributes
- **Weapons:** arming sword (balanced), war spear (long reach), bearded axe (slow, wide, staggers), yew longbow (ranged, no blocking), greatsword (huge sweeps; sold to Lords and above). Buy them at the armoury by your banners, and raise *Weapon forging* at the smithy to make every one of them hit harder.
- **Attributes:** 1 point each level, 2 each new rank, up to 10 in each.
  - **Prowess:** more damage, faster strikes, wider parry window.
  - **Fortitude:** more health and stamina, faster recovery.
  - **Command:** more men-at-arms, stronger men, bigger garrisons, cheaper recruits.
  - **Honor:** larger tithes, lower prices, faster captures.
- **Buildings** you stand behind, and the walls of any castle you fight inside, turn see-through.

## Install it like an app
Open the link, then: **iPhone** Share → Add to Home Screen · **Android** ⋮ → Install app. Once installed it opens full screen and works offline. Progress saves on the device.

## Tech
A static site with no build step: plain JavaScript ES modules plus [Three.js](https://threejs.org) r160 (vendored in `vendor/`, MIT licence). Every model is built from code, and all sound and music is synthesised in the browser.

| File | What it holds |
|---|---|
| `js/map.js` | The canon island: houses, territories, coastline, borders |
| `js/terrain.js` | The island as 3D terrain: heights, roads, forests, the Crownfell, walkability |
| `js/models.js` | Low-poly figures, castles, keeps, banners, the Wyrm |
| `js/units.js` | The knight, followers and enemies: combat, AI, effects |
| `js/conquest.js` | Territories, garrisons, capturing, rival-house war bands, income |
| `js/story.js` | The quest line, Act I to the Wyrm |
| `js/ui.js` | HUD, minimap, war map, dialogs, banner menu, title, ending |
| `js/input.js`, `js/audio.js`, `js/main.js` | Controls, synthesised sound, game loop and saves |

Run it locally with `python3 -m http.server` and open http://localhost:8000. For testing, `?jump=act2|act3|act4&patron=halloran|thorne|corvane` starts partway through the game, and `window.OATH` exposes the game.
