# Asset spec: every piece of art the game uses

This is the brief for anyone (a person or an image generator) who paints art for Banners of the Vale.
All art lives in `assets/` as PNG files and is linked from the files in `data/`. Replacing a PNG with
one of the same size and layout is all it takes; no code changes.

The current files are placeholders drawn by code (`tools/forge.html`). They are there to be painted over.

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
sheet with different counts works if those numbers are updated (the editor's Units tab does this).
`animation.scale` sets how large a frame is drawn relative to the other units; keep the figure's
height roughly in proportion (a goblin is small, a cyclops is huge).

**Heroes** carry their player's banner. Their sheet comes with a second file, `<hero id>.flag.png`:
the same layout, containing only the banner cloth in greys on transparent. The game tints it with the
player's colour and draws it on top. Paint the banner in the main sheet in a neutral grey too.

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

## Menu frames (9-patch and 3-patch)

| File | Used for | Size | Slice lines (image px: top, right, bottom, left) |
|---|---|---|---|
| `assets/ui/panel.png` | every dialog | 192 × 192 | 44 44 44 44 |
| `assets/ui/button.png` | buttons | 120 × 84 | 0 26 0 26 (3-patch) |
| `assets/ui/buttonPrimary.png` | main action (red) | 120 × 84 | 0 26 0 26 |
| `assets/ui/buttonGold.png` | highlighted action | 120 × 84 | 0 26 0 26 |
| `assets/ui/slot.png` | army slots | 64 × 64 | 16 16 16 16 |
| `assets/ui/ribbon.png` | dialog titles | 220 × 76 | 0 48 0 48 (3-patch) |

Images are drawn at twice the size they appear. Keep corners and end caps inside the slice lines; the
parts between the lines stretch. Slices, borders and where each frame applies are in `data/ui.json`
and can be changed (with live preview and draggable slice lines) in the editor's **Menu frames** tab.

## Towns

Each faction's town is a 720 × 300 panorama. In `data/factions.json` → `town`:
`background` replaces the drawn sky and ground; `images` gives one PNG per building id (drawn 110 px
tall at its slot, feet on the slot point); `slots` moves buildings. Every building, including the
faction's unique ones, can be repositioned by dragging in the editor's **Towns** tab.

## Regenerating the placeholders

`npm run dev`, then open `http://localhost:5173/tools/forge.html`. Leave "Overwrite" off to keep files
you have repainted. Afterwards, `python3 tools/compress_pngs.py` shrinks the PNGs to 256-colour palettes
(about 6× smaller). Single units and heroes can also be forged from the editor ("Forge sheet from look").
