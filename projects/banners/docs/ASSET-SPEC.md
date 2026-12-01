# Asset spec: every piece of art the game uses

This is the brief for anyone (a person or an image generator) who paints art for Banners of the Vale.
All art lives in `assets/` as PNG files and is linked from the files in `data/`. Replacing a PNG with
one of the same size and layout is all it takes; no code changes.

The current files are drawn by code with the forge (`forge.html`, see the last section). Paint over
any of them freely.

## Characters: sprite sheets

| | |
|---|---|
| Files | `assets/units/<unit id>.png`, `assets/heroes/<hero id>.png` |
| Linked from | `animation` in `data/units.json` and `data/heroes.json` |
| Frame | 192 × 192 px, transparent background |
| Feet | the character stands on the point (96, 168) of every frame: centred, 24 px above the bottom |
| Facing | right. The game mirrors it for the other side. |
| Rows | one row per clip, frames left to right, in this order (a row is left out when the unit lacks it) |

| Row | Clip | Frames | Notes |
|---|---|---|---|
| | idle | 8, loops | breathing, small weapon sway |
| | walk | 8, loops | full stride cycle; riders gallop |
| | attack | 8 | wind-up (frames 1–3), hit (4–5), recover (6–8) |
| | shoot | 8 | ranged units only: draw/aim, release on frame 5–6 |
| | cast | 8 | heroes and casters: raise, glow, release |
| | defend | 6 | ends in a braced pose that is held |
| | hurt | 6 | recoil and recover |
| | death | 10 | falls; the last frame stays on the field as the body |

The exact row of each clip, its frame count and speed are written in the unit's `animation.clips`, so a
sheet with different counts works if those numbers are updated.
`animation.scale` sets how large a frame is drawn relative to the other units; keep the figure's
height roughly in proportion (a goblin is small, a cyclops is huge).

**Heroes** carry their player's banner. Their sheet comes with a second file, `<hero id>.flag.png`:
the same layout, containing only the banner cloth in greys on transparent. The game tints it with the
player's colour and draws it on top. Paint the banner in the main sheet in a neutral grey too.

**Hero portraits** are faces for the hero screen, the hero card and the lobby:
`assets/portraits/<hero id>.png`, 224 × 224 px, linked from `portrait` in `data/heroes.json`. Head
and shoulders seen from the front, on the faction's colour, in a dark rounded frame like the icons.
The forge writes them as looping animated PNGs (16 frames, 140 ms each: breathing, a glance and a
blink); a still PNG works just as well.

The forge shrinks a figure that would not fit its frame (a raised banner, a lance, a wing, a body
lying down) and raises `animation.scale` to match, so nothing is ever cut off at the frame edge.

## Icons

128 × 128 px, transparent background where there is no frame.

| Kind | File | Linked from | Frame style now |
|---|---|---|---|
| Spells | `assets/icons/spells/<id>.png` | `icon` in `data/spells.json` | round medallion |
| Skills | `assets/icons/skills/<id>.png` | `icon` on each node in `data/skills.json` | heater shield, colour by branch |
| Artifacts | `assets/icons/artifacts/<id>.png` | `icon` in `data/artifacts.json` | square slot |
| Buildings | `assets/icons/buildings/<id>.png` | `icon` in `data/buildings.json` | rounded card |
| Resources | `assets/icons/resources/gold|wood|ore.png` | `resourceIcons` in `data/game.json` | none |
| Units | `assets/icons/units/<id>.png` | `icon` in `data/units.json` | portrait card |
| Heroes | `assets/icons/heroes/<id>.png` | `icon` in `data/heroes.json` | portrait card |

Icons are shown at 24–46 px, so they must read at a glance: one bold silhouette, strong value contrast.

## Towns

Each faction's town is a 720 × 300 panorama. In `data/factions.json` → `town`:
`background` replaces the drawn sky and ground; `images` gives one PNG per building id (drawn 110 px
tall at its slot, feet on the slot point); `slots` moves buildings. Every building, including the
faction's unique ones, can be repositioned with `slots`. `townStyle` picks the painted set:
`stone`, `rough`, `grave` or `frost`.

## The forge: painting characters from a look

Every unit and hero has a `look` in the data (`units.json → look`; for heroes,
`factions.json → heroLook` merged with `heroes.json → look`): colours, helmet, weapon, shield, mount
and so on. The field list is in `forge/look.ts`. The forge paints a look into a full sheet, a banner
mask for heroes and an icon, in the house style.

1. `pnpm dev`, then open `http://localhost:5188/forge.html` (it only exists in development).
2. Pick a character: the page shows its current sheet beside every forged clip, animating.
3. Edit its `look` in `public/data`, reload, compare.
4. **Save sheet, icon and data** writes the PNGs (256-colour palettes) into `public/assets` and
   the `animation` and `icon` entries into the data file.

From the console: `forge.save("lancer")`, `forge.saveMany([...])`, `forge.saveAll()`, and
`forge.saveBuildingIcons()` for the symbols in `forge/building-icons.ts`. Hand-painted sheets are
never touched unless you save that character.
