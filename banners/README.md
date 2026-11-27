# Banners of the Vale

A turn-based fantasy strategy game in the spirit of the 90s classics: ride a hero across an
adventure map, claim mines, build up your town, recruit armies and fight tactical battles on a
hex grid. Everything is drawn with **WebGL**, and every number, unit, building, spell, artifact,
terrain type and map is an **editable resource** in `data/`.

No build step and no dependencies, only Node 18+ for the dev server.

```sh
npm run dev          # or: node serve.mjs
# game:    http://localhost:5173
# editor:  http://localhost:5173/editor.html
```

The game loads its JSON with `fetch`, so open it through the server, not by double-clicking
`index.html`. Any static host works for playing (GitHub Pages included). Only saving from the
editor needs `serve.mjs`.

## Playing together

From the lobby you can play against the computer, or with a friend:

- **Two players, one device (hot-seat):** take turns at the same screen. A curtain hides the map
  between turns, and each side has its own fog of war.
- **Online:** press *Host a new online game* and send your friend the invite link (or the
  six-letter code). They play the red Barrow Clan, you play the blue Knights. You watch each
  other ride in real time. When one of you attacks the other, both of you command your own troops
  in the same battle.

Online play is peer-to-peer over WebRTC, using [PeerJS](https://peerjs.com) and its free public
broker for the handshake, so it works on any static host with no game server. Each browser keeps
its own save; if either of you reloads, reopen the same link and the game picks up where it was.
Some strict corporate or mobile networks block peer-to-peer connections. If the two of you can't
connect, try another network. For a more robust setup, run your own PeerServer and TURN server and
pass them in `src/net.js`.

For local testing without the internet, add `?net=local` to the URL: two tabs of the same browser
then talk over a BroadcastChannel.

## Project layout

```
index.html          game page
editor.html         resource editor
style.css           shared styles
serve.mjs           dev server: static files + saves data/*.json from the editor
src/gl.js           batched WebGL sprite renderer (WebGL2, falls back to WebGL1)
src/art.js          procedural sprites, objects and terrain, baked to textures
src/mapgen.js       random map generator and the hand-made map file format
src/data.js         loads and validates data/*.json, loads PNG overrides
src/game.js         adventure map, towns, AI, battles, lobby, turns, UI
src/net.js          two-player networking (PeerJS, or BroadcastChannel with ?net=local)
src/editor.js       resource editor
data/               all editable game resources (below)
assets/sprites/     your unit and hero PNGs (optional)
assets/tiles/       your terrain tile PNGs (optional)
```

## Editing resources

Use the editor (`/editor.html`) or edit the files by hand. Both are plain JSON, so changes
show up cleanly in git diffs.

| File | What it controls |
|---|---|
| `data/units.json` | Every creature: attack, defense, damage, health, speed, shots, cost, weekly growth, regeneration, and its look (colours, weapon, mount, scale) or a PNG `sprite`. |
| `data/factions.json` | Each faction's six units (dwelling tiers 1–6), dwelling names, castle stone colour, hero look/sprite. |
| `data/buildings.json` | Town buildings: costs, prerequisites, income, spells taught, marketplace. Dwellings are `d0`–`d5`. |
| `data/spells.json` | Spells: mana cost, target, effect (`damage`, `heal`, `speed`), `base + perPower × spell power`. |
| `data/artifacts.json` | Artifacts and their bonuses (`attack`, `defense`, `power`, `knowledge`, `movement`). |
| `data/terrain.json` | Terrain types: movement cost (`null` = impassable), minimap colour, map character, optional tile PNG. |
| `data/game.json` | Starting heroes, armies and resources, income, market rates, AI behaviour, battle grid size, map size and generation counts, and `map.file`. |
| `data/maps/*.json` | Hand-made maps (see below). |

### Custom art

- **Units and heroes:** put a PNG in `assets/sprites/`, facing right with the feet at the bottom
  edge, and set `"sprite": "assets/sprites/ogre.png"` on the unit (or `heroSprite` on a faction).
  It replaces the drawn sprite everywhere: map, battle, town and army slots.
- **Terrain:** a 40×40 PNG set as `"tile"` in `terrain.json` replaces that ground type.

Without a PNG, the sprite is drawn from the `look` block in a medieval, ink-outlined style, and you
can tweak it live in the editor. Look fields:

- **Clothing:** `body` (tunic), `hose`, `boots`, `tabard`, `cape`, `hood`, `cap` (straw hat), `fur` (mantle).
- **Armour:** `mail` (true/false), `helm` (colour), `helmType` (`nasal`, `kettle`, `great`), `crest`, `plume`, `trim`.
- **Heraldry:** `charge` (`cross`, `saltire`, `chevron`, `fleur`, `skull`, `star`, `tower`, `axes`), `chargeColor`,
  `shield` (field colour), `shieldCharge`.
- **Body:** `skin`, `beard`, `ears`, `oneEye`, `bulky`, `scale`.
- **Gear:** `weapon` (`fork`, `bow`, `pike`, `spear`, `sword`, `lance`, `club`, `sling`, `rock`, `banner`), `quiver`,
  `mount` (`horse`, `wolf`), `mountColor`, `caparison`.

Each faction in `factions.json` has a coat of arms (`heraldry`: field, charge, tincture), shown on its
hero card, castle and banners, and a `townStyle` (`stone` or `rough`) that picks the castle and
town art. The town screen shows a panorama that adds each building as you build it.

### Maps

Leave `game.json → map.file` as `null` for a random map every game (or set `map.seed` for a fixed
one). For a hand-made map, open the editor's **Map** tab, generate a starting point from a seed,
then edit it:

```json
{
  "width": 36, "height": 28,
  "layout": ["^^^^^^...", "^..TT,,..", "..."],
  "objects": [
    {"type":"castle","player":0,"x":3,"y":24},
    {"type":"castle","player":1,"x":32,"y":3},
    {"type":"mine","res":"gold","x":9,"y":20},
    {"type":"monster","unit":"ogre","count":12,"x":15,"y":12},
    {"type":"pile","res":"wood","amount":6,"x":5,"y":20},
    {"type":"chest","x":7,"y":21},
    {"type":"artifact","id":"blade","x":20,"y":9},
    {"type":"shrine","spell":"bolt","x":18,"y":14},
    {"type":"well","x":11,"y":6}
  ]
}
```

Each layout character is a terrain `char` from `terrain.json` (`.` grass, `,` dirt, `T` forest,
`^` mountains, `~` water, `=` road, `:` sand). **Use this map in the game** writes
`data/maps/custom.json` and points `map.file` at it.

Saved games live in the browser's localStorage. If you remove a unit that a save still uses, the
game starts a fresh campaign.

### The designers (editor.html)

Run `npm run dev` and open `http://localhost:5173/editor.html`. Besides the raw-JSON tabs there are dedicated designers:

- **Units**: stats, the drawn look, and a **Frame animation** section. Point it at a sprite sheet (one row per clip: idle, walk, attack, shoot, cast, defend, hurt, death), set the frame size, feet line, scale and frames per second, and the preview plays each clip. **Forge sheet from look** renders a full sheet from the drawn figure into `assets/` to paint over.
- **Armies**: each faction's six dwelling tiers, dwelling names, castle name, coat of arms, town art style, skill tree and hero roster, with an animated battle line.
- **Heroes**: name, faction, class, biography, portrait image, primary stats, starting spells, starting skills, starting army and an optional animation (`data/heroes.json`).
- **Skill trees**: drag skills around the board, tick what each one requires (all, or any one), and set its effects: attack, defense, power, knowledge, movement, income, spell damage, mana per day and more (`data/skills.json`). Heroes get skill points as they level up and spend them from the hero card.
- **Menu frames**: the 9-patch / 3-patch images for dialogs, buttons, slots and titles (`data/ui.json`), with draggable slice lines and a live preview.
- **Towns**: a backdrop image, an optional image per building, whether to draw the wall and keep, and building positions you drag right on the panorama (stored under `town` in `data/factions.json`).

The **Upload…** buttons save images into `assets/uploads/` through the dev server, which accepts PNG, JPEG, WebP and GIF under `assets/` only. On a static host, copy the file into `assets/` and type its path instead.

### Factions and unique buildings

Four factions: Highmere (knights), Gorrak Hold (clans), Freehold (the Free Company) and Gravemoor
(the Barrow Court: skeletons, zombies, ghosts, vampires, liches, death knights). Each town has two
buildings no other town has, set in `data/buildings.json` with a `faction` and one or more effects:

| Effect | Meaning | Used by |
|---|---|---|
| `growth: { tier, amount }` | extra recruits of that tier each week | Jousting lists, Cathedral, Goblin warren, Archery butts |
| `visitBonus: { attack / defense / power / knowledge }` | a visiting hero gains it once | Fighting pit, Unholy shrine |
| `restoreMana` | heroes in town regain all spell points | Cathedral |
| `reveal: n` | the town sees n tiles around it | Falconry |
| `raiseDead: pct` | a winning hero raises the town's tier-1 unit from pct % of the slain foes | Charnel pit |
| `slot: [x, y, scale]` | where it stands in the town panorama | all |

### Art: sprite sheets, icons and menu frames

Every unit and hero has a sprite sheet in `assets/units` / `assets/heroes` with eight clips (idle,
walk, attack, shoot, cast, defend, hurt, death); every spell, skill, artifact, building, resource, unit
and hero has an icon in `assets/icons`; dialogs, buttons, army slots and titles use 9-patch / 3-patch
frames from `assets/ui`, configured in `data/ui.json`. The current art is placeholder art drawn by
`tools/forge.html`, meant to be painted over. **[docs/ASSET-SPEC.md](docs/ASSET-SPEC.md)** gives the exact sizes and layouts.

### Test faction and free art

The **Free Company** (castle Freehold) started as the test faction for outside art; see `assets/test/ATTRIBUTION.md`.
Konrad's portrait is from the Codex Manesse (c. 1300, public domain) and the Freehold town backdrop is from the
Nuremberg Chronicle (1493, public domain). The Kenney *Tiny Dungeon* (CC0) sprites in `assets/test` are kept as
an example of a pixel-art sheet but are no longer used.

## How to play

You lead the blue castle (bottom left) and must capture the red castle (top right). Tap a tile
to plan a route, then tap it again to ride. Pick up resources, claim mines, beat wandering
creatures, build one structure a day in town and recruit every week. In battle, stacks act by
speed: click a hex to move, click an enemy to attack (the red hex shows where you strike from),
shoot with archers, or cast one hero spell per round.

Keys: `E` end day · `T` town · `Space` centre on hero · arrows pan · in battle `W` wait,
`D` defend, `A` auto.

All names, factions and art are original.
