import { addTroops, stackCount, transferArmy } from "../../model/rules/armies";
import {
  affordableRecruits,
  applyTrade,
  buildBlocker,
  buildingById,
  construct,
  dwellingUnit,
  upgradeTroops,
} from "../../model/rules/economy";
import { reveal } from "../../model/rules/fog";
import { canLearnSkill, maxMana, skillTreeOf } from "../../model/rules/heroes";
import { hire } from "../../model/rules/tavern";
import { heroInCastle } from "../../model/rules/world";
import { type Castle, purseOf } from "../../model/state";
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
  const hero = heroInCastle(state, castle);
  const army = hero ? hero.army : castle.garrison;
  if (!addTroops(army, unit.id, n)) {
    ctx.ui.toast("No free army slot");
    return;
  }
  castle.available[tier] = (castle.available[tier] ?? 0) - n;
  purseOf(state, castle.owner).gold -= n * unit.cost;
  done(ctx);
}

/** Upgrades the castle's creatures of a tier, in the garrison and the visiting hero's army. */
export function upgrade(ctx: Context, { castle, tier }: Intents["town/upgrade"]): void {
  const { content, game } = ctx;
  const state = game.state;
  if (!ownsTurn(ctx, castle)) return;
  const hero = heroInCastle(state, castle);
  const armies = hero ? [hero.army, castle.garrison] : [castle.garrison];
  const n = upgradeTroops(content, state, castle, tier, armies);
  const unit = content.units[dwellingUnit(content, castle, tier)];
  if (n > 0 && unit) ctx.ui.toast(`${n} upgraded to ${unit.name.toLowerCase()}`);
  else if (n === 0) ctx.ui.toast("Not enough gold, or no free army slot");
  done(ctx);
}

export function build(ctx: Context, { castle, building }: Intents["town/build"]): void {
  const { content, game } = ctx;
  const state = game.state;
  const def = buildingById(content, building);
  if (!def || !ownsTurn(ctx, castle) || buildBlocker(state, castle, def)) return;
  construct(content, state, castle, def);
  const hero = heroInCastle(state, castle);
  if (hero) learnFromTown(ctx, hero, castle);
  done(ctx);
}

export function trade(ctx: Context, { castle, trade }: Intents["town/trade"]): void {
  if (!ownsTurn(ctx, castle) || castle.owner === null) return;
  applyTrade(ctx.content, purseOf(ctx.game.state, castle.owner), trade);
  done(ctx);
}

export function hireHero(ctx: Context, { castle, hero: heroId }: Intents["town/hire"]): void {
  const { content, game } = ctx;
  const state = game.state;
  const owner = castle.owner;
  if (owner === null || !ownsTurn(ctx, castle)) return;
  const hero = hire(content, state, owner, castle, heroId);
  if (!hero) return;
  if (hero.x === castle.x && hero.y === castle.y) learnFromTown(ctx, hero, castle);
  game.log(
    `${hero.name} takes up ${state.mode === "ai" ? "your" : `${playerName(ctx, owner)}’s`} banner.`,
  );
  reveal(content, state, owner);
  done(ctx);
}

export function garrisonToHero(ctx: Context, { castle }: Intents["town/garrison-to-hero"]): void {
  const hero = heroInCastle(ctx.game.state, castle);
  if (!ownsTurn(ctx, castle) || !hero) return;
  transferArmy(castle.garrison, hero.army);
  done(ctx);
}

export function heroToGarrison(ctx: Context, { castle }: Intents["town/hero-to-garrison"]): void {
  const hero = heroInCastle(ctx.game.state, castle);
  if (!ownsTurn(ctx, castle) || !hero) return;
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
