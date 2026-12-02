# Game of Redundancy

A 2D platformer about the future of work. Walk from screen to screen. On each one, a worker is
doing their job. Talk to them (Monkey Island-style dialog tree), learn how the job *really* works,
then write the AI prompt that replaces them. Get it right before your rival arrives and the job is
yours. The worker loses everything, and you take their hat and move on. Be too slow and someone
else automates it first. Then you are the redundant one.

Plain ES modules, no build step. Serve the folder over HTTP (e.g. `python3 -m http.server` at the
repo root, then open `/redundancy/`). Opening the file directly won't work because browsers block
modules on `file://`.

## Controls

| | Keyboard | Touch |
|---|---|---|
| Move | ← → / A D | ◀ ▶ |
| Jump | ↑ / W / Space | ▲ |
| Talk | E / Enter / ↓ (or click the worker) | 💬 |
| Pick dialog option | 1–9 | tap |
| Notebook | N / 📓 | 📓 |
| Close panel | Esc | ✕ |

## Mechanics

- **Clock:** each day starts at 09:00. Walking spends time, every dialog choice costs 10 min
  (small talk 5), and a test deploy costs 30. The rival's arrival time gets earlier every day.
- **Insights:** some answers add a note ✎. Each note unlocks the correct line for one of five
  prompt slots: *Identity, Task, Trade secret, Voice, Golden rule*.
- **Mood ♥ (0–5, starts at 3):** compliments raise it. Rudeness lowers it. Trade secrets need ♥4.
  At ♥1 or less, workers **lie** and the fake note looks just like a real one. At ♥0 they throw
  you out, but you keep your notes.
- **Prompt:** each slot offers generic decoys, a job-specific decoy, and whatever you learned. You
  need 3/5 correct early on, 4/5 from day 3, 5/5 from day 5 and on the final screen.
- **Run:** 6 random jobs from the pool, then a final interview with the Prompt Engineer.

## Architecture (MVC)

```
js/
  config.js              tuning: physics, time costs, difficulty curve
  core/                  Emitter (pub/sub), seeded Rng
  data/                  CONTENT ONLY (no logic)
    generic.js           names, rivals, shared dialog, generic decoys
    jobs/*.js            one file per job; jobs/index.js registers them
  model/                 game rules; no DOM, no canvas
    GameModel.js         phases, clock, cutscene beats, run progression; emits events
    PlayerModel.js       platformer physics
    ScreenGenerator.js   random layout per screen (pits, platforms, crates, worker spot)
    DialogModel.js       dialog-tree walker, mood, lies, learned insights
    PromptModel.js       slot options + evaluation
    characters.js        random worker / rival looks
  view/                  reads the model, never mutates it
    Renderer.js          canvas scene + particles
    art/                 procedural pixel art + image-override registry
    HudView, DialogView, ComposerView, OverlayView, TouchControlsView, Sfx
  controller/
    InputController.js   keyboard + touch → per-frame input snapshot
    GameController.js    wires views' intents → model calls, model events → views; frame loop
```

The model emits `phase`, `beat`, `toast`, `sfx`, `screen` and `jobTaken`. Views only call the
callbacks the controller gives them.

## Adding a job

Copy `js/data/jobs/barista.js`, edit it, and import it in `js/data/jobs/index.js`. Make sure:
- every slot (`role task secret tone rule`) is `learn`ed by some node,
- `start` and `hub` nodes exist (generic options are appended to `hub` automatically),
- every node has `opts` or `back: true`,
- the trade secret sits behind `need: { mood: 4 }`, and a `lie` variant on some node teaches a
  key from `lies`.

## Replacing the art

All art is drawn in code at a 320×180 logical resolution. To use real sprites, put PNGs in
`assets/` and map keys in `js/view/art/manifest.js`, e.g.

```js
export const IMAGE_OVERRIDES = {
  'station.espresso': 'assets/espresso.png',
  'worker.barista': 'assets/barista.png',
  'bg.cafe': 'assets/cafe-bg.png',
};
```

Sprites are anchored bottom-centre at the entity's feet, face right, and are mirrored
automatically. The full key list is in `manifest.js`. Anything not overridden keeps the
procedural fallback, so art can be replaced one piece at a time.
