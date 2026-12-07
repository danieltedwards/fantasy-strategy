# Oathbound: Design

**One line:** a top-down 3D medieval action game where you fight your way across one island, from squire to king. Every territory is taken by fighting for its banner, rival houses wage a live war around you, and the story ends with a dragon.

**Principles:** play first, story second. Story arrives in one or two spoken lines and quick choices, never in pages of text. Something is always moving on the map. Every session (10 to 30 minutes) ends with something taken, earned or unlocked.

## Core loop
1. **Explore:** ride the roads, find enemy banners and war bands on the minimap.
2. **Fight:** real-time melee against telegraphed enemies.
3. **Take:** clear the guards, hold the banner ring for three seconds, and the land is yours.
4. **Grow:** gold from kills, captures and tithes (every 20 s per land) buys men-at-arms, upgrades and stronger garrisons.
5. **Defend:** rival houses march war bands on weak neighbours, including yours. Intercept them, or trust your walls.

## Combat
- **Knight:** a 4-hit sword chain (forehand, backhand, sweeping step, leaping slam; each weapon has its own chain), block (cuts damage to 20%, drains stamina; blocking as the enemy's blade glints parries, staggers the attacker and opens a riposte worth triple damage), dash strike (attack while sprinting or out of a roll), charged spin and the three-turn Tempest, dodge roll (invulnerable), sprint. Stamina gates everything.
- **Bodies:** every fighter is a skinned, jointed figure. Moves are hand paths and foot placements solved with IK, blended through springs, so weight shifts and follow-through come for free. Enemies coil and hang at the top of their swing: that pause is the tell.
- **Enemies telegraph** with a red disc under them. A large disc means an area slam.
- **Roster:** bandit (fast), soldier (shield, blocks), spearman (reach), archer (keeps distance, arrows can be blocked or rolled), captain (slam), champion (castle bosses: greatsword, combos, enrage at half health), wyrmlings, and the Hollow Wyrm (lunge then stuck, fire breath, fire rain, summons).
- **Followers:** men-at-arms follow in formation and join any fight near you.

## Conquest
- 22 territories in six regions. Seats are castles guarded by a champion. Other lands are keeps with a captain.
- Garrisons are numbers until you come near, then they become soldiers. Kill them and the number drops.
- **War:** every ~30 s each house may launch a war band from a strong land at a weaker hostile neighbour. War bands march in the open; near you they're real soldiers, far away they're resolved by strength.
- **Alliances:** depend on which house you served at the feast (3 blocs of 2 houses, plus you).

## Story (four acts)
| Act | You are | Beats |
|---|---|---|
| I · The Squire | Squire | Ser Edric's training (straw men, a sparring match), the bandit ambush (Lady Isolde: purse or favour), the Ember Tourney melee (3 bouts, then Bram Thorne), the poisoned king (**choose your house**), fight out of the hall, knighted (**choose your vow**) |
| II · The Holding | Knight | Ride to your holding, learn the banner, take your liege's target. The Ostry plot is revealed |
| III · War of Crowns | Lord → Warlord | Storm two great castles (champion bosses), then rule 12 lands |
| IV · The Waking | Warlord → King | The Crownfell opens. Slay the Hollow Wyrm. The ending reflects your vow |

## Next
- More side content on the roads: bandit camps, caravans, ruins with loot, wandering champions.
- Horses for faster riding, and siege engines for castle walls.
- Diplomacy beats in Act III: truces, betrayal by your ally, Ostry's agents.
- Difficulty settings, and a New Game+ that remembers which houses you've served.
