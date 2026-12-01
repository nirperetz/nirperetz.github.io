/**
 * A character's look: what the forge paints. Every field is optional; the painter falls back to
 * plain defaults. Colours are #rrggbb. Looks live in `public/data/units.json` (`look`), and for
 * heroes in `factions.json` (`heroLook`, shared) merged with `heroes.json` (`look`, per hero).
 */
export interface Look {
  /** Size relative to a man on foot (a goblin is 0.72, a cyclops 1.45). */
  scale?: number;

  // ---- body
  skin?: string;
  body?: string;
  hose?: string;
  boots?: string;
  /** Wider body and limbs: ogres, berserkers. */
  bulky?: boolean;
  /** Chain mail on the torso and sleeves. */
  mail?: boolean;
  tabard?: string;
  /** Heraldic charge on the tabard or caparison: cross, fleur, star, skull, ... */
  charge?: string;
  chargeColor?: string;
  /** A red cross on the chest when there is no tabard. */
  cross?: boolean;
  /** A fur mantle over the shoulders. */
  fur?: string;
  cape?: string;
  /** A high collar behind the head. */
  collar?: string;
  /** A long robe hiding the legs. */
  robe?: string;
  /** Trim colour for robes, caparisons and great helms. */
  trim?: string;
  /** Tattered hems. */
  rags?: boolean;
  quiver?: boolean;
  /** Shoulder guards carved from bone, a skull on each. */
  pauldrons?: string;
  /** A glowing pendant on a chain, in this colour. */
  amulet?: string;
  /** Wisps and floating skulls circling a portrait, in this colour. */
  aura?: string;

  // ---- head
  hair?: string;
  /** Long hair or braids down the back (needs `hair`). */
  braids?: boolean;
  beard?: string;
  /** `full` (default) down the chest, or `short`: trimmed close along the jaw. */
  beardStyle?: "full" | "short";
  /** Grey flecks through the beard: salt and pepper. */
  beardFleck?: string;
  /** `crop`: hair cut short, high at the temples. */
  hairStyle?: "crop";
  /** Round sunglasses: the lens colour (`glassesFrame` for the rims). */
  glasses?: string;
  glassesFrame?: string;
  ears?: boolean;
  oneEye?: boolean;
  eyeGlow?: string;
  /** A bare skull for a head. */
  skull?: boolean;
  helm?: string;
  helmType?: "nasal" | "kettle" | "great" | "horned" | "crown";
  crest?: string;
  plume?: string;
  /** Hood colour, or true for the body colour. */
  hood?: string | boolean;
  cap?: string;
  wizardHat?: string;

  // ---- creature bodies
  /** Bones for a torso. */
  ribs?: boolean;
  /** A spirit: no legs, a wisp. */
  ghost?: boolean;
  /** Stoops forward, arms reaching. */
  shamble?: boolean;
  /** A whole mythical body instead of a person: `body` is the hide, `trim` the belly. */
  beast?: "dragon" | "griffin" | "hydra";
  /** Wing colour for dragons and griffins. */
  wings?: string;
  horns?: string;
  /** How many heads a hydra has (3 to 7). */
  heads?: number;
  /** A beast's head on a man's body: a minotaur's bull or a kobold's lizard. */
  head?: "bull" | "lizard";
  /** A reptile tail, in this colour. */
  tail?: string;
  /** A man's body on a horse's: `mountColor` is the horse, there is no saddle. */
  centaur?: boolean;

  // ---- arms
  weapon?: Weapon;
  /** Glow colour of a staff's orb. */
  orb?: string;
  shield?: string;
  shieldShape?: "heater" | "round";
  shieldCharge?: string;
  /** A hunting bird on the off hand. */
  falcon?: string;

  // ---- mount
  mount?: "horse" | "wolf" | "bonehorse" | "bear" | "drake";
  mountColor?: string;
  mane?: string;
  caparison?: string;

  /** Banner cloth colour; heroes paint it grey and the game tints it with the player colour. */
  flag?: string;
}

export const WEAPONS = [
  "sword",
  "axe",
  "hammer",
  "club",
  "scythe",
  "claws",
  "fork",
  "spear",
  "pike",
  "lance",
  "javelin",
  "bow",
  "sling",
  "rock",
  "staff",
  "banner",
] as const;
export type Weapon = (typeof WEAPONS)[number];

/** How a weapon moves when the figure attacks or shoots. */
export type Motion = "swing" | "thrust" | "throw" | "bow" | "staff";

export const MELEE_MOTION: Record<Weapon, Motion> = {
  sword: "swing",
  axe: "swing",
  hammer: "swing",
  club: "swing",
  scythe: "swing",
  claws: "swing",
  banner: "swing",
  staff: "swing",
  rock: "swing",
  sling: "swing",
  bow: "swing",
  fork: "thrust",
  spear: "thrust",
  pike: "thrust",
  lance: "thrust",
  javelin: "thrust",
};

export const RANGED_MOTION: Record<Weapon, Motion> = {
  ...MELEE_MOTION,
  bow: "bow",
  staff: "staff",
  sling: "throw",
  rock: "throw",
  javelin: "throw",
  spear: "throw",
  axe: "throw",
  hammer: "throw",
};
