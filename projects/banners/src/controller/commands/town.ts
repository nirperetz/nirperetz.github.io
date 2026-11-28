import { addTroops, stackCount, transferArmy } from "../../model/rules/armies";
import {
  affordableRecruits,
  applyTrade,
  buildBlocker,
  buildingById,
  construct,
  dwellingUnit,
} from "../../model/rules/economy";
import { reveal } from "../../model/rules/fog";
import { canLearnSkill, createHero, maxMana, skillTreeOf } from "../../model/rules/heroes";
import { heroAt, isHeroInCastle } from "../../model/rules/world";
import type { Castle } from "../../model/state";
import type { Context, Intents } from "../context";
import { playerName } from "../text";
import { learnFromTown } from "./adventure";
import { save, share } from "./persist";

/** Town and hero management. Each command checks it is allowed, changes the model, commits. */

const ownsTurn = (ctx: Context, castle: Castle): boolean => {
  const state = ctx.game.state;
  return (
    castle.owner !== null && ctx.session.isLocal(state, castle.owner) && ctx.session.isMyTurn(state)
  );
};

function done(ctx: Context): void {
  ctx.game.commit();
  share(ctx);
}

export function recruit(ctx: Context, { castle, tier, count }: Intents["town/recruit"]): void {
  const { content, game } = ctx;
  const state = game.state;
  if (!ownsTurn(ctx, castle) || castle.owner === null) return;
  const n = Math.min(count, affordableRecruits(content, state, castle, tier));
  const unit = content.units[dwellingUnit(content, castle, tier)];
  if (!unit || n <= 0) return;
  const hero = state.heroes[castle.owner];
  const army = isHeroInCastle(hero, castle) ? hero.army : castle.garrison;
  if (!addTroops(army, unit.id, n)) {
    ctx.ui.toast("No free army slot");
    return;
  }
  castle.available[tier] = (castle.available[tier] ?? 0) - n;
  state.resources[castle.owner].gold -= n * unit.cost;
  done(ctx);
}

export function build(ctx: Context, { castle, building }: Intents["town/build"]): void {
  const { content, game } = ctx;
  const state = game.state;
  const def = buildingById(content, building);
  if (!def || !ownsTurn(ctx, castle) || buildBlocker(state, castle, def)) return;
  construct(content, state, castle, def);
  const hero = castle.owner === null ? null : state.heroes[castle.owner];
  if (isHeroInCastle(hero, castle)) learnFromTown(ctx, hero, castle);
  done(ctx);
}

export function trade(ctx: Context, { castle, trade }: Intents["town/trade"]): void {
  if (!ownsTurn(ctx, castle) || castle.owner === null) return;
  applyTrade(ctx.content, ctx.game.state.resources[castle.owner], trade);
  done(ctx);
}

export function hireHero(ctx: Context, { castle }: Intents["town/hire"]): void {
  const { content, game } = ctx;
  const state = game.state;
  const owner = castle.owner;
  if (
    owner === null ||
    !ownsTurn(ctx, castle) ||
    state.heroes[owner] ||
    heroAt(state, castle.x, castle.y)
  )
    return;
  const purse = state.resources[owner];
  if (purse.gold < content.rules.heroHireCost) return;
  purse.gold -= content.rules.heroHireCost;
  const hero = createHero(content, state.setup[owner].spareHero, owner, castle.x, castle.y);
  hero.movement = 0;
  state.heroes[owner] = hero;
  transferArmy(castle.garrison, hero.army);
  learnFromTown(ctx, hero, castle);
  game.log(
    `${hero.name} takes up ${state.mode === "ai" ? "your" : `${playerName(ctx, owner)}’s`} banner.`,
  );
  reveal(content, state, owner);
  done(ctx);
}

export function garrisonToHero(ctx: Context, { castle }: Intents["town/garrison-to-hero"]): void {
  const hero = castle.owner === null ? null : ctx.game.state.heroes[castle.owner];
  if (!ownsTurn(ctx, castle) || !isHeroInCastle(hero, castle)) return;
  transferArmy(castle.garrison, hero.army);
  done(ctx);
}

export function heroToGarrison(ctx: Context, { castle }: Intents["town/hero-to-garrison"]): void {
  const hero = castle.owner === null ? null : ctx.game.state.heroes[castle.owner];
  if (!ownsTurn(ctx, castle) || !isHeroInCastle(hero, castle)) return;
  transferArmy(hero.army, castle.garrison);
  done(ctx);
}

export function learnSkill(ctx: Context, { hero, skill }: Intents["hero/learn"]): void {
  const { content, game, session } = ctx;
  const node = skillTreeOf(content, hero).nodes[skill];
  if (
    !session.isLocal(game.state, hero.owner) ||
    hero.skillPoints <= 0 ||
    !canLearnSkill(hero, node)
  )
    return;
  hero.skills.push(node.id);
  hero.skillPoints--;
  hero.mana = Math.min(maxMana(content, hero), hero.mana);
  ctx.ui.toast(`${hero.name} learns ${node.name}`);
  game.commit();
  save(ctx);
  share(ctx);
}

export function dismissStack(ctx: Context, { hero, slot }: Intents["hero/dismiss"]): void {
  if (!ctx.session.isLocal(ctx.game.state, hero.owner)) return;
  if (stackCount(hero.army) <= 1) {
    ctx.ui.toast("Your hero needs at least one stack");
    return;
  }
  hero.army[slot] = null;
  done(ctx);
}
