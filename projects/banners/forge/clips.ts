import { BACK_REST, FRONT_REST, type Pose, restPose } from "./figure";
import { type Look, MELEE_MOTION, type Motion, RANGED_MOTION } from "./look";

/**
 * The animation clips: for each frame, a pose plus the effects drawn over it. Frame counts and
 * speeds follow docs/ASSET-SPEC.md so forged sheets drop into the game unchanged.
 */

export type ClipName = "idle" | "walk" | "attack" | "shoot" | "cast" | "defend" | "hurt" | "death";

export interface ClipSpec {
  frames: number;
  fps: number;
  loop: boolean;
}

export const CLIP_SPECS: Record<ClipName, ClipSpec> = {
  idle: { frames: 8, fps: 7, loop: true },
  walk: { frames: 8, fps: 12, loop: true },
  attack: { frames: 8, fps: 16, loop: false },
  shoot: { frames: 8, fps: 14, loop: false },
  cast: { frames: 8, fps: 12, loop: false },
  defend: { frames: 6, fps: 14, loop: false },
  hurt: { frames: 6, fps: 16, loop: false },
  death: { frames: 10, fps: 12, loop: false },
};

/** Drawn over the figure, in figure units relative to the marks the painter leaves. */
export interface Effects {
  /** A white arc in front of the figure, 0..1 through the swing. */
  slash?: number;
  /** A glow around the hand (cast) or weapon tip (staff). */
  glow?: { at: "hand" | "tip"; strength: number; color: string };
  /** Speed lines from the weapon tip as a shot leaves. */
  release?: number;
  /** Red flash over the whole figure. */
  tint?: number;
  /** Overall opacity. */
  alpha?: number;
  /** Dragonfire from the mouth, 0..1 through the breath. */
  fire?: number;
}

export interface Frame {
  pose: Pose;
  fx: Effects;
}

/** The clips a character has, in sheet row order. */
export function clipsFor(options: { ranged: boolean; caster: boolean }): ClipName[] {
  const clips: ClipName[] = ["idle", "walk", "attack"];
  if (options.ranged) clips.push("shoot");
  if (options.caster) clips.push("cast");
  clips.push("defend", "hurt", "death");
  return clips;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Piecewise-linear through keys [[t, value], ...] with smoothing between them. */
function keyed(keys: readonly (readonly [number, number])[], t: number): number {
  const first = keys[0];
  if (!first) return 0;
  if (t <= first[0]) return first[1];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (!a || !b) continue;
    if (t <= b[0]) return lerp(a[1], b[1], ease((t - a[0]) / (b[0] - a[0])));
  }
  return keys[keys.length - 1]?.[1] ?? 0;
}

export function frameOf(look: Look, clip: ClipName, i: number): Frame {
  const spec = CLIP_SPECS[clip];
  // Looping clips spread over a full cycle; one-shot clips end exactly on their last frame.
  const t = spec.loop ? i / spec.frames : i / (spec.frames - 1);
  const pose = { ...restPose(look), t };
  const fx: Effects = {};
  if (look.beast) {
    beastFrame(look, clip, t, pose, fx);
    return { pose, fx };
  }
  const weapon = look.weapon ?? "claws";
  const mounted = Boolean(look.mount || look.centaur);
  const rest = pose.frontArm;
  const wave = Math.sin(t * Math.PI * 2);

  switch (clip) {
    case "idle":
      pose.bob = (wave + 1) * 0.3;
      pose.frontArm = rest + wave * 0.05;
      if (!look.falcon) pose.backArm += wave * 0.04;
      pose.gait = [0, 0, 0.04 * wave, 0];
      if (look.ghost) pose.lift = 1 + wave;
      break;

    case "walk": {
      const phase = t * Math.PI * 2;
      if (mounted) {
        const g = (o: number) => Math.sin(phase + o * Math.PI * 2) * 0.55;
        pose.gait = [g(0), g(0.15), g(0.5), g(0.65)];
        pose.mountBob = -Math.abs(Math.sin(phase)) * 1.2;
        pose.bob = Math.sin(phase * 2) * 0.4;
      } else {
        pose.legs = [Math.sin(phase) * 0.5, -Math.sin(phase) * 0.5];
        pose.bob = -Math.abs(Math.cos(phase)) * 0.9 + 0.5;
        if (!look.falcon) pose.backArm = BACK_REST - Math.sin(phase) * 0.35;
        pose.frontArm = rest + Math.sin(phase) * 0.12;
        if (look.ghost) {
          pose.legs = [0, 0];
          pose.lift = 1.5 + Math.sin(phase) * 1.2;
        }
      }
      break;
    }

    case "attack":
      attack(pose, fx, MELEE_MOTION[weapon], t, rest, mounted);
      break;

    case "shoot":
      attack(pose, fx, RANGED_MOTION[weapon], t, rest, mounted, look.orb);
      break;

    case "cast": {
      pose.frontArm = keyed(
        [
          [0, rest],
          [0.3, -1.35],
          [0.7, -1.25],
          [1, rest],
        ],
        t,
      );
      pose.weaponTurn = keyed(
        [
          [0, 0],
          [0.3, 0.9],
          [0.7, 0.9],
          [1, 0],
        ],
        t,
      );
      pose.bob = -keyed(
        [
          [0, 0],
          [0.4, 0.8],
          [1, 0],
        ],
        t,
      );
      const s = keyed(
        [
          [0, 0],
          [0.3, 0.2],
          [0.5, 1],
          [0.75, 0.7],
          [1, 0],
        ],
        t,
      );
      fx.glow = { at: "hand", strength: s, color: look.orb ?? "#9fd4ff" };
      break;
    }

    case "defend": {
      const k = ease(t);
      pose.lean = lerp(pose.lean, pose.lean - 0.08, k);
      pose.bob = k * 1.2;
      pose.guard = k;
      // Shields come up; banners stay upright; other weapons are raised to parry.
      const guard = look.shield ? rest - 0.5 : weapon === "banner" ? rest - 0.2 : -0.6;
      pose.frontArm = lerp(rest, guard, k);
      pose.weaponTurn = look.shield || weapon === "banner" ? 0 : k * 0.5;
      pose.legs = [k * 0.18, -k * 0.22];
      break;
    }

    case "hurt": {
      const k = keyed(
        [
          [0, 0],
          [0.2, 1],
          [1, 0],
        ],
        t,
      );
      pose.lean -= k * 0.22;
      pose.dx = -k * 2;
      pose.frontArm = rest - k * 0.4;
      fx.tint = keyed(
        [
          [0, 0.55],
          [0.4, 0.3],
          [1, 0],
        ],
        t,
      );
      break;
    }

    case "death": {
      fx.tint = keyed(
        [
          [0, 0.5],
          [0.3, 0.15],
          [1, 0],
        ],
        t,
      );
      const stagger = keyed(
        [
          [0, 0],
          [0.2, 1],
          [0.35, 0.6],
        ],
        t,
      );
      const fall = keyed(
        [
          [0, 0],
          [0.25, 0],
          [0.75, 1],
          [1, 1],
        ],
        t,
      );
      pose.frontArm = rest - stagger * 0.6 + fall * 0.9;
      pose.backArm = BACK_REST - stagger * 0.4;
      if (mounted) {
        pose.mountFall = fall;
        pose.riderFall = look.centaur ? 0 : fall;
        pose.gait = [fall * 1.2, fall * 1.1, -fall * 1.2, -fall * 1.1];
        pose.lean = -stagger * 0.1;
      } else {
        pose.lean = -stagger * 0.15 + fall * (Math.PI / 2);
        pose.lift = fall * 5.5;
        pose.legs = [fall * 0.3, -fall * 0.2];
      }
      if (look.ghost) fx.alpha = 1 - fall * 0.6;
      break;
    }
  }
  return { pose, fx };
}

function attack(
  pose: Pose,
  fx: Effects,
  motion: Motion,
  t: number,
  rest: number,
  mounted: boolean,
  orb?: string,
): void {
  const lunge = keyed(
    [
      [0, 0],
      [0.3, -0.06],
      [0.5, 0.14],
      [1, 0],
    ],
    t,
  );
  pose.lean += lunge;
  if (!mounted)
    pose.legs = [
      keyed(
        [
          [0, 0],
          [0.5, 0.35],
          [1, 0],
        ],
        t,
      ),
      keyed(
        [
          [0, 0],
          [0.5, -0.3],
          [1, 0],
        ],
        t,
      ),
    ];
  switch (motion) {
    case "swing":
      pose.frontArm = keyed(
        [
          [0, rest],
          [0.3, -2.1],
          [0.45, 0.2],
          [0.6, 1.1],
          [1, rest],
        ],
        t,
      );
      fx.slash = t > 0.32 && t < 0.66 ? (t - 0.32) / 0.34 : undefined;
      break;
    case "thrust":
      pose.weaponTurn = keyed(
        [
          [0, 0],
          [0.3, 0.55],
          [0.5, 0.75],
          [1, 0],
        ],
        t,
      );
      pose.frontArm = keyed(
        [
          [0, rest],
          [0.3, rest + 0.35],
          [0.5, 0.05],
          [1, rest],
        ],
        t,
      );
      pose.reach = keyed(
        [
          [0, 0],
          [0.3, -2.5],
          [0.5, 6],
          [0.7, 4],
          [1, 0],
        ],
        t,
      );
      break;
    case "throw":
      pose.frontArm = keyed(
        [
          [0, rest],
          [0.35, -2.4],
          [0.55, -0.2],
          [0.7, 0.5],
          [1, rest],
        ],
        t,
      );
      fx.release = t > 0.5 && t < 0.8 ? (t - 0.5) / 0.3 : undefined;
      break;
    case "bow":
      pose.frontArm = keyed(
        [
          [0, rest],
          [0.25, 0],
          [0.75, 0],
          [1, rest],
        ],
        t,
      );
      pose.weaponTurn = keyed(
        [
          [0, 0],
          [0.25, FRONT_REST],
          [0.75, FRONT_REST],
          [1, 0],
        ],
        t,
      );
      pose.backArm = keyed(
        [
          [0, BACK_REST],
          [0.25, 0.2],
          [0.55, -0.1],
          [0.65, BACK_REST - 0.6],
          [1, BACK_REST],
        ],
        t,
      );
      pose.draw = keyed(
        [
          [0, 0],
          [0.25, 0.2],
          [0.55, 1],
          [0.6, 0],
          [1, 0],
        ],
        t,
      );
      fx.release = t > 0.55 && t < 0.85 ? (t - 0.55) / 0.3 : undefined;
      break;
    case "staff":
      pose.frontArm = keyed(
        [
          [0, rest],
          [0.3, -0.7],
          [0.7, -0.7],
          [1, rest],
        ],
        t,
      );
      pose.weaponTurn = keyed(
        [
          [0, 0],
          [0.3, 1.1],
          [0.7, 1.1],
          [1, 0],
        ],
        t,
      );
      fx.glow = {
        at: "tip",
        strength: keyed(
          [
            [0, 0],
            [0.35, 0.3],
            [0.55, 1],
            [0.8, 0.3],
            [1, 0],
          ],
          t,
        ),
        color: orb ?? "#9fd4ff",
      };
      break;
  }
}

/** Dragons, griffins and hydras: wing beats, a lunging neck and snapping jaws. */
function beastFrame(look: Look, clip: ClipName, t: number, pose: Pose, fx: Effects): void {
  const flier = look.beast !== "hydra";
  const wave = Math.sin(t * Math.PI * 2);
  const folded = flier ? -0.35 : 0;
  pose.wing = folded;
  switch (clip) {
    case "idle":
      pose.bob = (wave + 1) * 0.3;
      pose.neck = wave * 0.08;
      pose.wing = folded + wave * 0.08;
      pose.gait = [0, 0, 0.05 * wave, 0];
      break;

    case "walk": {
      const phase = t * Math.PI * 2;
      if (flier) {
        // Flyers take off: a full wing beat, legs tucked, rising and falling.
        pose.wing = Math.sin(phase) * 1.05;
        pose.lift = 5 + Math.sin(phase + 1.2) * 2;
        pose.gait = [0.9, 0.95, -0.7, -0.6];
        pose.neck = -0.15 + Math.sin(phase + 0.6) * 0.06;
        pose.lean = -0.05;
      } else {
        const g = (o: number) => Math.sin(phase + o * Math.PI * 2) * 0.45;
        pose.gait = [g(0), g(0.5), g(0.5), g(0)];
        pose.bob = Math.sin(phase * 2) * 0.5;
        pose.neck = Math.sin(phase) * 0.1;
      }
      break;
    }

    case "attack":
    case "shoot":
    case "cast":
      pose.neck = keyed(
        [
          [0, 0],
          [0.3, -0.7],
          [0.5, 0.9],
          [0.75, 0.7],
          [1, 0],
        ],
        t,
      );
      pose.jaw = keyed(
        [
          [0, 0],
          [0.3, 0.35],
          [0.45, 1],
          [0.8, 0.8],
          [1, 0],
        ],
        t,
      );
      pose.lean = keyed(
        [
          [0, 0],
          [0.3, -0.06],
          [0.5, 0.07],
          [1, 0],
        ],
        t,
      );
      pose.wing = keyed(
        [
          [0, folded],
          [0.3, flier ? -1 : 0],
          [0.55, flier ? 0.6 : 0],
          [1, folded],
        ],
        t,
      );
      if (look.beast === "dragon") fx.fire = t > 0.42 && t < 0.9 ? (t - 0.42) / 0.48 : undefined;
      break;

    case "defend": {
      const k = ease(t);
      pose.wing = lerp(folded, flier ? -1 : 0, k);
      pose.neck = -0.6 * k;
      pose.lean = -0.06 * k;
      pose.jaw = 0.4 * k;
      break;
    }

    case "hurt": {
      const k = keyed(
        [
          [0, 0],
          [0.2, 1],
          [1, 0],
        ],
        t,
      );
      pose.lean = -k * 0.1;
      pose.dx = -k * 2;
      pose.neck = -k * 0.6;
      pose.jaw = k * 0.7;
      pose.wing = folded - k * 0.4;
      fx.tint = keyed(
        [
          [0, 0.55],
          [0.4, 0.3],
          [1, 0],
        ],
        t,
      );
      break;
    }

    case "death": {
      const fall = keyed(
        [
          [0, 0],
          [0.25, 0],
          [0.8, 1],
          [1, 1],
        ],
        t,
      );
      pose.mountFall = fall;
      pose.gait = [fall * 1.2, fall * 1.1, -fall * 1.2, -fall * 1.1];
      pose.neck = keyed(
        [
          [0, 0],
          [0.2, -0.8],
          [0.8, 1],
          [1, 1],
        ],
        t,
      );
      pose.jaw = keyed(
        [
          [0, 0],
          [0.2, 1],
          [0.7, 0.3],
          [1, 0.2],
        ],
        t,
      );
      pose.wing = flier
        ? keyed(
            [
              [0, folded],
              [0.2, -1],
              [0.85, 1.1],
              [1, 1.1],
            ],
            t,
          )
        : 0;
      fx.tint = keyed(
        [
          [0, 0.5],
          [0.3, 0.15],
          [1, 0],
        ],
        t,
      );
      break;
    }
  }
}
