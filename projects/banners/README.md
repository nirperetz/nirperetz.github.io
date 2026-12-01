# Banners of the Vale

A turn-based fantasy strategy game: ride a hero across an inked map, claim mines, build up your
town, recruit armies and fight tactical battles on a hex grid. Play the computer, hot-seat on one
device, or online with a friend through an invite link (peer to peer, no server).

TypeScript (strict), Vite, WebGL for the map and battlefield, plain DOM for the interface.
No UI framework.

```sh
pnpm install
pnpm dev          # http://localhost:5188
pnpm test         # model tests (Vitest)
pnpm check        # lint + format check (Biome)
pnpm build        # typecheck, then build into ../../banners (the live site folder)
```

The site has no build step on Cloudflare Pages, so `pnpm build` writes the finished game into
`/banners` at the repository root and that folder is committed. Never edit `/banners` by hand.

For online testing without the internet, add `?net=local`: two tabs of one browser then talk over
a BroadcastChannel. In development the app context is on `window.vale` for the console.

## Architecture

MMVC in the Robotlegs tradition: **M**odels hold state and announce changes with signals,
**V**iews draw and report input, **M**ediators connect the two, and **C**ommands carry out
what the player asks for. Dependencies only point inward:

```
view ──signal──▶ mediator ──intent──▶ command ──▶ model ──signal──▶ mediator ──▶ view
```

| Layer | Folder | Knows about | Never touches |
|---|---|---|---|
| Core | `src/core` | nothing | — |
| Content | `src/content` | core | DOM, game state |
| Model | `src/model` | content, core | DOM, controller, view |
| Controller | `src/controller` | model, ports | DOM, views |
| Services | `src/services` | model | DOM, views |
| View | `src/view` | content, model types | controller, mediators |
| Mediators | `src/mediators` | everything above | — |

- **`content/`** reads `public/data/*.json`, fills defaults and validates every cross-reference,
  so a typo in a data file fails at start-up with the file and id named.
- **`model/`** is the game itself and has no DOM: `state.ts` (the saved game, plain JSON),
  `rules/` (economy, heroes, armies, pathfinding, fog), `battle/` (hex rules and battle AI),
  `mapgen.ts`, `adventure-ai.ts`, and three models with signals: `GameModel`, `SessionModel`
  (who sits at this screen), `BattleModel`. It all runs in Node, which is how it is tested.
- **`controller/`** holds the commands. `context.ts` lists every **intent** a player can
  express and the `Context` (the dependency container, a typed object); `commands/index.ts` maps
  each intent to one command. `ports.ts` declares what commands need from the screen (`UiPort`,
  `BattlePresenter`); the view layer implements them, so commands stay DOM-free.
  `battle/runner.ts` sequences a battle: rules, then input from a local player, the AI or the
  remote player, then animation.
- **`services/`** are the outside world: saves in localStorage, and the online transport
  (PeerJS, loaded only when you go online).
- **`view/`** draws. `gl/renderer.ts` is a small batched WebGL sprite renderer; `art/` paints the
  procedural ink art (terrain, map objects, heraldry, towns, battlefield); `map/` and `battle/`
  are the two canvases; `hud/` and `screens/` are DOM views built with a tiny `h()` helper.
  Views are passive: they render props and dispatch signals.
- **`mediators/`** turn model changes into view props and view signals into intents.
  `ui-adapter.ts` implements the controller's `UiPort`. `main.ts` wires everything once.

Adding a feature usually means: a rule in `model/`, an intent in `controller/context.ts` plus a
command mapped in `commands/index.ts`, and a view signal the mediator turns into that intent.

## Design system

The look is defined by tokens in `src/styles/tokens.css`: palette, semantic colours, type
scale, spacing, radii, shadows, motion. Canvas colours (player colours, map background) are read
from the same tokens at start-up, so re-theming is one file. Components (`view/ui/components.ts`)
have matching CSS in `styles/components.css`; layouts live in `hud.css`, `screens.css` and
`battle.css`. Fonts: Cinzel (display), Inter (interface), Cormorant Garamond (flavour text).

## Content

Everything you balance or rename is in `public/data/`:

| File | Controls |
|---|---|
| `units.json` | stats, cost, growth, abilities, sprite sheet and icon of every creature (abilities below) |
| `factions.json` | the six units per faction, dwelling names, heraldry, town style and layout, heroes, skill tree |
| `heroes.json` | heroes: faction, class, stats, spells, skills, starting army, specialty, portrait, sprite sheet |
| `buildings.json` | costs, requirements, income, spells taught, unique buildings and their effects |
| `spells.json`, `artifacts.json`, `skills.json` | magic (circles I–V, effects, targets), treasure, and skill trees (ranks, faction branches, secret combinations) |
| `terrain.json` | terrain kinds and obstacles: cost, colour, painted decor, where they grow, optional tile image |
| `game.json` | start resources, income, market, AI, difficulties, map sizes, battle grid, generation |

**Heroes and guards.** Each player may lead up to `maxHeroes` heroes (`game.json`), hired in a
town's tavern for `heroHireCost`; the computer hires up to `ai.maxHeroes`. Wandering monsters
guard the eight tiles around them: routes go around them when they can, and a hero who steps next
to one is attacked. Necromancy (`necromancy` skill effect, the charnel pit) raises a share of the
slain as `necromancyUnit` after a won battle.

**Skill trees.** `skills.json → trees`: every faction's tree `extends` the shared `default` tree
and adds its own `factionBranch`. A node has `ranks` (each rank adds its `effects` again), `requires`
(all, or any with `requireAny`) and may be `hidden` with a `hint`: a secret combination shown as a
riddle until its requirements are met. `glyph` and `branchColors` let the forge paint its icon
(`forge.saveSkillIcons()`). **Spells** have a `level` (circle 1–5; heroes learn up to circle 2 plus
their wisdom), an `effect` (`damage`, `heal`, `resurrect`, `speed`, `slow`, `bloodlust`,
`stoneskin`, `weakness`, `shield`, `bless`), a `target` (`enemy`, `ally`, `allEnemies`,
`allAllies`), and optionally `area` or `chain`. Spell mastery (Basic, Advanced, Expert) makes every
spell 50% stronger per step.

**Troop upgrades.** Every unit names its `upgrade` (and the upgraded unit its `upgradeOf`). The
buildings `u0`–`u5` (`upgrades: tier`) upgrade a dwelling: it then trains the upgraded unit, and the
troops already in the castle can be upgraded for the difference in price.

**Creature abilities** (all optional in `units.json`): `flying`, `breath` (also burns the enemy
behind the target), `strikesAll` (hits every adjacent enemy), `blast` (shots hit the enemies around
the target), `lifeDrain` (% of damage healed, raising its own dead), `doubleStrike`, `unanswered`
(no retaliation), `charge` (% damage per hex moved), `deathblow` (% chance of double damage),
`crushing` (% of defense ignored), `evasion` (% chance an attack misses), `shieldWall` (% less damage
from shots), `retaliations` (per round), `blessed` (always maximum damage) and `regenerates`.

**Hero specialties** (`heroes.json → specialty`): a `name` and `description`, plus any of `effects`
(skill effects such as `income` or `scouting`), `unit` (`id` with `attack`, `defense`, `speed` for
that unit's stacks) and `spell` (`id` with a `percent` boost).

**Game settings.** The lobby offers difficulty, 2–4 players and map size. `game.json →
difficulties` sets each level's `playerGold` and `aiGold` (start gold multipliers), `aiIncome`,
the computer's `attackRatio` and `graceDays`, and a `monsters` strength multiplier; `mapSizes`
sets each size's `width` and `height`. Extra players lead a random unused faction; online games are
always two players.

**Terrain and obstacles** (`terrain.json`, one entry per kind). `cost` is the movement cost
(`null` makes it an obstacle nobody can walk through). The map generator picks the first entry
whose `gen` bands (`elevation`, `moisture`, `heat`, each `[min, max]` from 0 to 1) fit the tile,
so order matters; an entry without `gen` (the road) is only placed by hand or by the generator's
roads. `scatter: { on: [ids], chance }` sprinkles an obstacle such as boulders over other ground.
Until there is art, `view/art/terrain.ts` paints each kind from its `color`, its `ground` (the
terrain painted underneath) and its `decor` (`water`, `stipple`, `strokes`, `dunes`, `reeds`,
`cracks`, `lava`, `road`, or standing `trees`, `denseTrees`, `pines`, `peaks`, `snowPeaks`,
`hills`, `boulders`). Give an entry a `tile` image and it replaces the painted tile.

Each faction also names a `townStyle` (`stone`, `rough`, `grave`, `frost`, `ember`) for its town panorama,
and its two unique buildings are painted in `view/art/town.ts`.

Set `game.json → map.file` to a hand-made map (`width`, `height`, `layout` rows of terrain
characters, `objects`) to replace the random map. `docs/ASSET-SPEC.md` describes the sprite
sheets and icons in `public/assets/`.

## Art: the forge

Characters are painted from a `look` (colours, helmet, weapon, shield, mount, or a whole beast
body such as a dragon, griffin or hydra) by the forge, a dev-only page at
`http://localhost:5188/forge.html`. It previews every clip next to the current
sheet and saves the sheet, banner mask, icon and data entry in one click. It lives in `forge/`
(figure painter, animation clips, sheet layout, palette PNG encoder) and never ships in the build;
`forge/vite-plugin.ts` adds the dev-server endpoints that write into `public/`. Details are in
`docs/ASSET-SPEC.md`.

Saves are kept per browser. Changing the save format bumps `SAVE_VERSION` in `model/state.ts`,
which starts players on a fresh campaign instead of loading a save that no longer fits.
