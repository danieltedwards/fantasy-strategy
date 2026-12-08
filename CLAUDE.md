# Oathbound: notes for AI sessions

- This is its own standalone project. Do not mix it with the owner's other games (rum-and-ruin, ace-western-story, etc.); those are separate repos and separate projects.
- The owner wants **gameplay-first** games: interactive, real-time, quick to pick up, very little reading. Story goes in short spoken lines and 2–3 button choices. Never turn this into a text or storybook game.
- Static site, no build step. ES modules plus vendored Three.js (`vendor/three.module.min.js`, mapped as `three` by the import map in `index.html`). `js/map.js` is a classic script that defines `globalThis.OB.MAP` (the canon island) and loads before the modules.
- Deployed by GitHub Pages from the repo root. Bump `VERSION` in `sw.js` whenever files change, and keep its `CORE` list in sync with the files.
- Test with Playwright against `python3 -m http.server`. `?jump=act2|act3|act4|act5|act6|skarrow&patron=halloran|thorne|corvane` starts mid-game (act4 = the Broken Oath, act5 = the Wyrm, act6 = ship north, skarrow = on the northern isle), and `window.OATH` exposes the game (`OATH.S` is the save state, `OATH.story`, `OATH.conquest`).
- All models are code-built and all audio is synthesised. Original content only.
- Characters: `js/rig.js` builds one skinned mesh per look (cached by look) on a fixed skeleton; `js/anim.js` holds poses and clips as channels (hand targets in chest space, blade direction, feet on the ground) that the rig solves with IK. Tune moves in `dev/preview.html` (window.add / step / camAt) before trying them in the game.

