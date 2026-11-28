# Oathbound — Design Document

A choose-your-path medieval fantasy chronicle crossed with a Risk-style war for one island.
You rise from a nobody to a squire, then a knight, then a lord. Then you decide who rules the isle of Hallowmere,
if anyone survives what sleeps beneath it.

**Platform:** browser, phone first. Plain HTML/CSS/JS, no build step, saves in the browser.
**Look:** an illuminated manuscript. Vellum pages, vermilion rubrics, gold-leaf initials, an ink-drawn map.

---

## 1. Length and pacing

| | Target |
|---|---|
| Full campaign (Acts I–IV) | 6–10 hours |
| A sitting | 30–60 minutes. Every page autosaves. |
| Volume I (built now: Acts I–II) | about 1–2 hours |
| Replay | 20–40 hours for players who chase every path, ending and difficulty |

Rules that keep it moving and stop it turning into a grind:

1. **No timers and no waiting.** Every bit of progress comes from a decision.
2. **Something new every 10–15 minutes**: a mechanic, a region, a character or a major choice.
3. **The world moves without you.** Rival houses recruit, attack each other and take land every season.
4. **Pressure rises.** Each act raises the stakes. The waking Wyrm is a clock that never stops.
5. **Choices close doors.** Siding with one house makes enemies of others, and the story remembers.

## 2. The world

**Hallowmere** is an island. Three hundred years ago the first kings chained the **Hollow Wyrm**, a fire-drake,
beneath the **Crownfell**, the black mountain at the island's heart. The binding holds as long as the six houses
"keep faith": *While the six are one, the Wyrm will sleep.* **Embercraft**, fire-magic from the Wyrm's blood, is banned.

| House | Sigil | Region | Seat | Character |
|---|---|---|---|---|
| Halloran | The Golden Bell | The Heartvale (center) | Emberhold | The crown. Old King Osric, drunk Prince Aurel, sharp Princess Maud |
| Corvane | The Black Heron | The Fenmarch (west) | Heronmere | Marsh lords and schemers. Lady Isolde |
| Thorne | The Red Bramble | The Highmoors (north) | Thornhold | Honest brutes. Lord Garrick, his nephew Bram |
| Merrow | The Silver Eel | The Saltreach (south) | Merrowport | Traders, ships, loans. Countess Sabeth |
| Ostry | The Grey Owl | The Ashcliffs (east) | Owlspire | Scholars. Magister Fenwick, **the secret villain** |
| Dunmore | The Iron Key | The Gatelands (northeast) | Ironkey | Silent mercenary lords |

**The central mystery:** King Osric is killed by embercraft at the Feast of Embers, and the blame falls on Thorne.
In truth Ostry did it to break the "six as one" oath and wake the Wyrm. Clues are scattered across every
path. How many you find changes what you learn at the end of each act.

## 3. Structure

| Act | Title | Length | Player is | Core play | Status |
|---|---|---|---|---|---|
| I | The Squire | ~45 min | Squire | Story pages, duels, the joust | **Built** |
| II | The Holding | ~1–2 hrs | Knight with one holding | Story + war map (orders, battles, season cards) | **Opening built** (first two years) |
| III | The War of Six Crowns | ~3–4 hrs | Lord, then a great lord | The full map, diplomacy, betrayals, sieges of seats | Planned |
| IV | The Waking | ~1–2 hrs | Contender for the island | The Wyrm rises. Unite the houses or conquer them | Planned |

### Act I — The Squire (built)
1. **The Hedge Knight.** Choose a birth (Forge-born, Abbey foundling, or the unclaimed bastard of Lord Garrick
   Thorne). Convince Ser Edric Vane to take you as his squire.
2. **Steel and Straw.** Pick two of four trainings. A tutorial duel. Fireside stories hold Edric's secret and the Wyrm rhyme.
3. **The King's Road.** Rescue Lady Isolde from brigands: charge, flank or run. Running leaves Edric wounded.
   The brigands carry a Thorne-red cloth, the first clue.
4. **The Ember Tourney.** A market, the joust, and the squires' melee against Bram Thorne.
5. **The Feast of Embers.** The king burns. **The big choice:** save the Halloran heirs, defend Lord Garrick,
   or follow Lady Isolde. Then Edric holds the stair. Leave him, or turn back and fight for him.
6. **Oathbound.** Knighted by your new liege, or by Edric himself if he lived. Swear a vow: Mercy, Glory or Truth.

### Act II — The Holding (opening built)
The war map opens. Your liege's choice decides your holding, your allies and your charge:

| Liege | Holding | Allies | Charge |
|---|---|---|---|
| Halloran | Kestrel Keep | Halloran, Merrow | Take Redmoor Tower and hold 3 lands |
| Thorne | Greystone | Thorne, Dunmore | Take Kestrel Keep and hold 3 lands |
| Corvane | Brackwater (your home village) | Corvane, Ostry (!) | Take Kestrel Keep and hold 4 lands |

You have 8 seasons (two years). There are three endings to Volume I: **The Taken Tower** (victory),
**The Long Winter** (stalemate), and **The Burned Holding** (defeat, with the option to retry Act II).

## 4. Systems

**Stats:** Might (blow damage), Guard (health), Wits (truer tells, better checks), Horsemanship (joust).
Also Renown (extra orders at 10), Honor (a moral axis that later acts will read), and silver.

**Relationships:** Edric, Isolde, Aurel, Maud, Garrick, Bram. Each runs from −5 to +5 and changes what characters say and offer.

**Checks:** a stat check shows its odds before you choose, and success and failure lead to different pages.

**The duel:** Strike beats Feint, Guard beats Strike, Feint beats Guard. Strikes cost stamina, guards win it back.
Before each exchange the foe shows a *tell*, and your Wits set how often it is true. Foes adapt if you repeat yourself.

**The joust:** three passes. Aim for the shield (wide mark, 1 point) or the helm (narrow mark, 2 points, can unhorse).
Lower your lance as the marker crosses the gilded mark. Horsemanship widens the mark.

**The war:** 3 orders per season (4 at Renown 10).
- Raise levies: 5 silver for 3 troops.
- Fortify: 8 silver for +1 wall level, up to 2.
- March between your own lands.
- Attack a hostile neighbor.

Riding your knight is free once a season. Where the knight stands, your host fights harder, and you may challenge the
enemy champion (a duel) before the battle. Battles open with a tactic triangle (Charge beats Flank, Flank beats Hold, Hold beats Charge)
and then resolve in clashes. Winter weakens attackers. Rival houses recruit where they're threatened and attack only on clear odds.

**Season cards:** 14 story events. Some belong to one liege only, and some hold clues: the glowing well, the owl-ring assassin, Isolde's letter.

## 5. Replay ("the Book of Chronicles")
- Each page you've seen is recorded across every playthrough ("44 / 69 pages illuminated").
- Choices you made in an earlier chronicle show a gilt **✦ a path you have walked before** mark.
- Endings found are tracked.
- Choices that branch: 3 births × 3 lieges × 3 vows × Edric lives or dies, plus dozens of smaller flags that change text.

## 6. Roadmap
1. Playtest Volume I and tune balance (the duel AI, war difficulty, season length).
2. **Act III:** the full map, diplomacy (truces, marriages, betrayal), sieges of house seats, and evidence of
   Ostry's plot spreading. Your Act I/II flags matter here: Edric alive, Bram's debt, Merrow loans, clues found.
3. **Act IV:** the Wyrm wakes. The Crownfell opens. Endings depend on vow, honor, alliances and the truth uncovered.
4. Difficulty levels (Squire / Knight / Lord) and an optional "Ironman" save.
5. Sound: a soft lute loop and bell sounds, started from a button.
