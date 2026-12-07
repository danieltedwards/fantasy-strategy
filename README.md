# Oathbound

A medieval fantasy action game for the browser. You play a squire on the isle of Hallowmere and fight your way up to king. You fight in real time, take territory banner by banner, and end the game by slaying the Hollow Wyrm.

**Play:** https://danieltedwards.github.io/fantasy-strategy/

## How it plays
- **You're the knight on screen.** Walk the whole island in 3D, seen from above. Every fighter is a detailed, jointed figure (plate, mail, leather, robes, trolls) whose whole body moves through each blow: hips and shoulders wind up, weight shifts onto the front foot, the blade follows through, capes and plumes swing behind.
- **Combat with flow.** Tap attack for a 4-hit chain (forehand, backhand, sweeping step, leaping overhead slam). Block just as an enemy's blade glints to **parry**, then strike for a **riposte** that hits three times as hard. Attack while sprinting or straight out of a roll for a **dash strike**. Hold attack to charge a **spinning sweep**, or hold longer for the three-turn **Tempest**.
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
| Attack (keep tapping for the full combo; you keep moving) | J / left click | ⚔ (🏹 with the bow) |
| Dash strike: attack while sprinting, or right after a roll | Shift + J | ⚔ after ↻ |
| Spinning sweep: hold attack, then release (hold longer for the Tempest) | hold J / left click | hold ⚔ |
| Block (block as the enemy's blade glints to parry, then attack to riposte) | K / right click (hold) | 🛡 (hold) |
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
- **Weapons:** arming sword (balanced 4-hit chain), war spear (long reach: thrust, thrust, sweep, lunge), bearded axe (slow and wide, ending in a staggering chop), yew longbow (ranged, no blocking), greatsword (two-handed sweeps ending in a leaping cleave; sold to Lords and above). Buy them at the armoury by your banners, and raise *Weapon forging* at the smithy to make every one of them hit harder.
- **Attributes:** 1 point each level, 2 each new rank, up to 10 in each.
  - **Prowess:** more damage, faster strikes, wider parry window.
  - **Fortitude:** more health and stamina, faster recovery.
  - **Command:** more men-at-arms, stronger men, bigger garrisons, cheaper recruits.
  - **Honor:** larger tithes, lower prices, faster captures.
- **Buildings** you stand behind, and the walls of any castle you fight inside, turn see-through. They're still solid, and so are trees, rocks and fence posts.

## The fantasy island
- **Monster lairs (☠ on the map):** troll caves, spider hollows with glowing fungus, haunted barrows ringed by rune stones, and crystal ruins. Trolls, giant spiders and their Broodmother, wraiths, the Barrow King and the Crystal Warden live there. Clear a lair to open its chest: treasure, plus a Rune of Power (+1 attribute point) the first time.
- **Living world:** windmills and farms, will-o'-wisps, the bones of an ancient dragon on the Crownfell, House Ostry's floating-crystal mage spire, and a six-minute day/night cycle.
- **Everything in the top bar opens something:** your stats (character), gold (treasury), men (your company), weapon (arsenal), the quest line (quest log), the minimap (the full map), plus the character, map and pause buttons.

## Install it like an app
Open the link, then: **iPhone** Share → Add to Home Screen · **Android** ⋮ → Install app. Once installed it opens full screen and works offline. Progress saves on the device.

## Tech
A static site with no build step: plain JavaScript ES modules plus [Three.js](https://threejs.org) r160 (vendored in `vendor/`, MIT licence). Every model is built from code, and all sound and music is synthesised in the browser. Characters are skinned meshes on real skeletons; arms and legs are posed with two-bone IK, and every joint runs through damped springs, so moves blend and follow through.

| File | What it holds |
|---|---|
| `js/map.js` | The canon island: houses, territories, coastline, borders |
| `js/terrain.js` | The island as 3D terrain: heights, roads, forests, the Crownfell, walkability |
| `js/rig.js` | Skinned characters: skeleton, armour, helmets, faces, capes, shields and weapons, plus the IK solver |
| `js/anim.js` | Animation: stances, attack clips, walking and running gaits, spring blending, cape and plume motion |
| `js/models.js` | Castles, keeps, banners, lairs, the spider and the Wyrm |
| `js/units.js` | The knight, followers and enemies: combos, parries, specials, AI, effects |
| `js/conquest.js` | Territories, garrisons, capturing, rival-house war bands, income |
| `js/story.js` | The quest line, Act I to the Wyrm |
| `js/ui.js` | HUD, minimap, war map, dialogs, banner menu, title, ending |
| `js/input.js`, `js/audio.js`, `js/main.js` | Controls, synthesised sound, game loop and saves |

Run it locally with `python3 -m http.server` and open http://localhost:8000. `dev/preview.html` is a turntable for checking characters and moves outside the game. For testing, `?jump=act2|act3|act4&patron=halloran|thorne|corvane` starts partway through the game, and `window.OATH` exposes the game.
