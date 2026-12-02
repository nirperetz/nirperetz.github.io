import { NAMES, SKIN_TONES, HAIR_COLORS, HAIR_STYLES, RIVALS } from '../data/generic.js';

/** Rolls a random worker for a job: name + randomized look over the job's outfit. */
export function makeWorker(rng, job, pos) {
  const look = {
    skin: rng.pick(SKIN_TONES),
    hair: rng.pick(HAIR_COLORS),
    hairStyle: rng.pick(HAIR_STYLES),
    height: rng.int(0, 2),
    shirt: job.outfit.shirt,
    pants: job.outfit.pants,
    accessory: job.outfit.accessory || null,
    hat: job.outfit.hat || null,
  };
  return {
    name: rng.pick(NAMES),
    look,
    x: pos.x,
    y: pos.y,
    facing: -1,
    state: 'normal', // normal | poor | dying | grave
    fall: 0,
    hatTaken: false,
    idleT: rng.range(0, 10),
  };
}

export function makeRival(rng) {
  const r = rng.pick(RIVALS);
  return {
    ...r,
    look: {
      skin: rng.pick(SKIN_TONES),
      hair: rng.pick(HAIR_COLORS),
      hairStyle: rng.pick(['short', 'slick', 'bun']),
      height: 1,
      shirt: r.shirt,
      pants: '#2c3140',
      accessory: 'vest',
      hat: null,
      laptop: true,
    },
    x: -20,
    y: 0,
    facing: 1,
    walkT: 0,
    visible: false,
    hats: [],
  };
}

export const PLAYER_LOOK = {
  skin: '#e0ac69',
  hair: '#2b1d14',
  hairStyle: 'short',
  height: 1,
  shirt: '#3d6fd8',
  pants: '#2b2f3a',
  accessory: 'hoodie',
  hat: null,
  laptop: true,
};
