import { PRIMARY_STATS, type PrimaryStat } from "../../content/types";
import { sleep } from "../../core/async";
import { randomInt } from "../../core/random";
import { addTroops, campArmy, emptyArmy, transferArmy, troopCount } from "../../model/rules/armies";
import { isSeen, reveal } from "../../model/rules/fog";
import {
  circleName,
  learnableSkills,
  maxMana,
  maxSpellCircle,
  skillBonus,
  xpForLevel,
} from "../../model/rules/heroes";
import { findPaths, routeTo, stepCost } from "../../model/rules/pathfinding";
import {
  activeHero,
  castles,
  guardianOf,
  heroAt,
  heroesOf,
  objectAt,
  removeHero,
  removeObject,
  selectHero,
  tileIndex,
  tileXY,
} from "../../model/rules/world";
import {
  type Castle,
  type Hero,
  type MapObject,
  type MonsterCamp,
  purseOf,
  setupOf,
} from "../../model/state";
import { type FightResult, fight } from "../battle/runner";
import type { Context, Intents } from "../context";
import { playerName, waitingText } from "../text";
import { persist, share } from "./persist";
import { checkGameOver } from "./turns";

/** Moving heroes across the map and everything that happens where they arrive. */

const STAT_LABEL: Record<PrimaryStat, string> = {
  attack: "Attack",
  defense: "Defense",
  power: "Spell power",
  knowledge: "Knowledge",
};

export async function travel(ctx: Context, { x, y }: Intents["hero/travel"]): Promise<void> {
  const { content, game, session } = ctx;
  const state = game.state;
  if (!session.isMyTurn(state)) return ctx.ui.toast(waitingText(ctx));
  if (session.busy) return;
  const hero = activeHero(state, session.viewer(state));
  if (!hero) return;
  const route = routeTo(findPaths(content, state, hero), tileIndex(state, x, y));
  if (route.length) await walk(ctx, hero, route);
}

/** Makes one of the viewer's heroes the one that moves, and centres on them. */
export function selectHeroCommand(ctx: Context, { hero: id }: Intents["hero/select"]): void {
  const { game, session } = ctx;
  const state = game.state;
  if (session.busy) return;
  const hero = state.heroes.find((h) => h.id === id && session.isLocal(state, h.owner));
  if (!hero || hero.owner !== session.viewer(state)) return;
  selectHero(state, hero);
  ctx.ui.centerOn(hero.x, hero.y);
  game.commit();
}

/** Walks a hero along a route, stopping when movement runs out or something is in the way. */
export async function walk(ctx: Context, hero: Hero, route: number[]): Promise<void> {
  const { content, game, session } = ctx;
  const state = game.state;
  const local = session.isLocal(state, hero.owner);
  const wasBusy = session.busy;
  session.update({ busy: true, walking: hero });
  try {
    let from = tileIndex(state, hero.x, hero.y);
    for (const step of route) {
      const cost = stepCost(content, state, from, step);
      if (hero.movement < cost) {
        if (local) ctx.ui.toast("Out of movement for today");
        break;
      }
      const { x, y } = tileXY(state, step);
      const friend = heroAt(state, x, y, hero);
      if (friend && friend.owner === hero.owner) {
        if (local) ctx.ui.toast(`${friend.name} is camped there`);
        break;
      }
      hero.movement -= cost;
      const object = objectAt(state, x, y);
      // A monster next to this tile attacks first, unless that monster is what we walk into.
      const guard = guardianOf(state, x, y);
      if (guard && guard !== object) {
        if (!object && !friend) {
          hero.x = x;
          hero.y = y;
          if (local) {
            reveal(content, state, hero.owner);
            game.commit();
          }
        }
        if (local) ctx.ui.toast(`${content.units[guard.unit]?.name ?? "Monsters"} block the way!`);
        const won = await fightMonster(ctx, hero, guard);
        if (won && (object || friend)) await enterTile(ctx, hero, x, y);
        break;
      }
      if (object || friend) {
        await enterTile(ctx, hero, x, y);
        break;
      }
      hero.x = x;
      hero.y = y;
      from = step;
      if (local) {
        reveal(content, state, hero.owner);
        game.commit();
        share(ctx);
        await sleep(75);
      } else if (isSeen(state, session.viewer(state), x, y)) {
        game.commit();
        await sleep(60);
      }
    }
  } finally {
    session.update({ busy: wasBusy, walking: null });
  }
  game.commit();
  checkGameOver(ctx);
  if (local) persist(ctx);
}

/** A hero steps onto an occupied tile: fight what is there, then take or visit it. */
async function enterTile(ctx: Context, hero: Hero, x: number, y: number): Promise<boolean> {
  const { content, game } = ctx;
  const state = game.state;
  const bonus = content.rules.heroBattleXpBonus;

  const rival = heroAt(state, x, y, hero);
  if (rival) {
    const r = await fight(
      ctx,
      { owner: hero.owner, hero, army: hero.army, kind: "hero" },
      { owner: rival.owner, hero: rival, army: rival.army, kind: "hero" },
    );
    if (!r.attackerWon) {
      rival.army = r.defenderArmy;
      heroFalls(ctx, hero, r);
      await gainExperience(ctx, rival, r.defenderXp + bonus);
      return false;
    }
    hero.army = r.attackerArmy;
    heroFalls(ctx, rival, r);
    await gainExperience(ctx, hero, r.attackerXp + bonus);
  }

  const object = objectAt(state, x, y);
  if (object?.kind === "monster" && !(await fightMonster(ctx, hero, object))) return false;

  if (object?.kind === "castle" && object.owner !== hero.owner) {
    if (object.garrison.some(Boolean)) {
      const r = await fight(
        ctx,
        { owner: hero.owner, hero, army: hero.army, kind: "hero" },
        { owner: object.owner, hero: null, army: object.garrison, kind: "garrison" },
      );
      if (!r.attackerWon) {
        object.garrison = r.defenderArmy;
        heroFalls(ctx, hero, r);
        return false;
      }
      hero.army = r.attackerArmy;
      await gainExperience(ctx, hero, r.attackerXp);
    }
    object.garrison = emptyArmy();
    object.owner = hero.owner;
    chronicle(ctx, hero, `${object.name} falls to ${hero.name}!`);
  }

  hero.x = x;
  hero.y = y;
  if (object && state.objects.includes(object)) await visit(ctx, hero, object);
  reveal(content, state, hero.owner);
  return true;
}

/** A hero fights a camp of monsters; true when the hero wins and the camp is gone. */
async function fightMonster(ctx: Context, hero: Hero, camp: MonsterCamp): Promise<boolean> {
  const { content, game, session } = ctx;
  const state = game.state;
  // Diplomacy: part of the camp lays down its weapons and joins the hero.
  const diplomacy = Math.min(100, skillBonus(content, hero, "diplomacy"));
  const joining = Math.floor((camp.count * diplomacy) / 100);
  const unit = content.units[camp.unit];
  if (joining > 0 && unit && addTroops(hero.army, camp.unit, joining)) {
    camp.count -= joining;
    const text = `${joining} ${unit.name.toLowerCase()} join ${hero.name}'s banner.`;
    chronicle(ctx, hero, text);
    if (session.isLocal(state, hero.owner)) ctx.ui.toast(text);
    if (camp.count <= 0) {
      removeObject(state, camp);
      game.commit();
      return true;
    }
  }
  const r = await fight(
    ctx,
    { owner: hero.owner, hero, army: hero.army, kind: "hero" },
    { owner: null, hero: null, army: campArmy(camp), kind: "creatures" },
  );
  if (!r.attackerWon) {
    camp.count = troopCount(r.defenderArmy) || camp.count;
    heroFalls(ctx, hero, r);
    return false;
  }
  hero.army = r.attackerArmy;
  removeObject(state, camp);
  chronicle(
    ctx,
    hero,
    `${hero.name} defeats the ${content.units[camp.unit]?.name.toLowerCase() ?? "creatures"}.`,
  );
  await gainExperience(ctx, hero, r.attackerXp);
  return true;
}

/** A beaten hero dies, or after a retreat rides home without an army. */
function heroFalls(ctx: Context, hero: Hero, result: FightResult): void {
  const state = ctx.game.state;
  const home = castles(state, hero.owner)[0];
  const attackerRetreated = result.retreated && !result.attackerWon;
  if (attackerRetreated && home && !heroAt(state, home.x, home.y, hero)) {
    hero.army = emptyArmy();
    hero.movement = 0;
    hero.x = home.x;
    hero.y = home.y;
    ctx.game.log(`${hero.name} retreats to ${home.name} without an army.`);
    return;
  }
  removeHero(state, hero);
  if (setupOf(state, hero.owner).computer && !heroesOf(state, hero.owner).length)
    state.aiRespawnDay[hero.owner] = state.day + ctx.content.rules.ai.respawnDays;
  const viewer = ctx.session.viewer(state);
  ctx.game.log(
    hero.owner === viewer
      ? `${hero.name} has fallen.`
      : state.mode === "ai"
        ? `The enemy hero ${hero.name} is slain!`
        : `${hero.name} of ${playerName(ctx, hero.owner)} has fallen.`,
  );
}

/** Logs an event if the player here could see it. */
function chronicle(ctx: Context, hero: Hero, text: string): void {
  const state = ctx.game.state;
  const viewer = ctx.session.viewer(state);
  if (hero.owner === viewer || isSeen(state, viewer, hero.x, hero.y)) ctx.game.log(text);
}

const bonusText = (ctx: Context, artifact: string): string =>
  Object.entries(ctx.content.artifacts[artifact]?.bonus ?? {})
    .map(([k, v]) => `+${v} ${k === "power" ? "spell power" : k}`)
    .join(", ");

async function visit(ctx: Context, hero: Hero, object: MapObject): Promise<void> {
  const { content, game, session } = ctx;
  const state = game.state;
  const local = session.isLocal(state, hero.owner);
  const purse = purseOf(state, hero.owner);
  switch (object.kind) {
    case "pile": {
      const plunder = object.resource === "gold" ? skillBonus(content, hero, "plunder") : 0;
      const amount = Math.round(object.amount * (1 + plunder / 100));
      purse[object.resource] += amount;
      removeObject(state, object);
      if (local) ctx.ui.toast(`+${amount} ${object.resource}${plunder ? " (plunder)" : ""}`);
      return;
    }
    case "chest": {
      removeObject(state, object);
      const gold = Math.round(
        randomInt(Math.random, 5, 15) * 100 * (1 + skillBonus(content, hero, "plunder") / 100),
      );
      const xp = gold - 500;
      const choice = local
        ? await ctx.ui.choose({
            title: "Treasure chest",
            body: [
              `You pry open an old chest holding ${gold} gold. Keep it, or give it to the villagers for ${xp} experience?`,
            ],
            choices: [
              { label: `Take ${gold} gold`, tone: "primary" },
              { label: `Gain ${xp} experience` },
            ],
          })
        : 0;
      if (choice === 0) purse.gold += gold;
      else await gainExperience(ctx, hero, xp);
      return;
    }
    case "artifact": {
      const def = content.artifacts[object.artifact];
      hero.artifacts.push(object.artifact);
      removeObject(state, object);
      chronicle(
        ctx,
        hero,
        `${hero.name} finds the ${def?.name ?? "artifact"} (${bonusText(ctx, object.artifact)}).`,
      );
      if (local)
        await ctx.ui.choose({
          title: def?.name ?? "Artifact",
          body: [`An artifact of old. It grants ${bonusText(ctx, object.artifact)}.`],
          choices: [{ label: "Take it", tone: "primary" }],
          image: def?.icon ?? null,
        });
      return;
    }
    case "mine":
      if (object.owner !== hero.owner) {
        object.owner = hero.owner;
        const name =
          object.resource === "gold"
            ? "gold mine"
            : object.resource === "wood"
              ? "sawmill"
              : "ore pit";
        chronicle(ctx, hero, `${hero.name} claims a ${name}.`);
      }
      return;
    case "well":
      if (hero.mana < maxMana(content, hero)) {
        hero.mana = maxMana(content, hero);
        if (local) ctx.ui.toast("Spell points restored");
      }
      return;
    case "shrine": {
      const spell = content.spells[object.spell];
      if (spell && spell.level > maxSpellCircle(content, hero)) {
        if (local)
          ctx.ui.toast(
            `${spell.name} is a ${circleName(spell.level)} spell: ${hero.name} needs more wisdom`,
          );
        return;
      }
      if (!hero.spells.includes(object.spell)) {
        hero.spells.push(object.spell);
        chronicle(ctx, hero, `${hero.name} learns ${spell?.name ?? object.spell}.`);
      } else if (local) ctx.ui.toast(`You already know ${spell?.name ?? object.spell}`);
      return;
    }
    case "castle":
      if (object.owner === hero.owner) {
        transferArmy(object.garrison, hero.army);
        learnFromTown(ctx, hero, object);
        if (local) ctx.ui.openTown(object);
      }
      return;
    case "monster":
      return;
  }
}

/** A hero in its own town learns the guild's spells and takes the buildings' bonuses. */
export function learnFromTown(ctx: Context, hero: Hero, castle: Castle): void {
  const { content, game, session } = ctx;
  for (const b of content.buildings) {
    if (!castle.built[b.id]) continue;
    for (const s of b.teaches) {
      const spell = content.spells[s];
      if (spell && spell.level <= maxSpellCircle(content, hero) && !hero.spells.includes(s))
        hero.spells.push(s);
    }
    if (b.restoreMana) hero.mana = Math.max(hero.mana, maxMana(content, hero));
    const key = `${castle.x},${castle.y}:${b.id}`;
    if (b.visitBonus && !hero.visited[key]) {
      hero.visited[key] = true;
      for (const [stat, value] of Object.entries(b.visitBonus))
        hero[stat as PrimaryStat] += value ?? 0;
      if (session.isLocal(game.state, hero.owner)) ctx.ui.toast(`${hero.name}: ${b.description}`);
    }
  }
}

/** Adds experience; each level raises a primary stat and grants skill points. */
export async function gainExperience(ctx: Context, hero: Hero, xp: number): Promise<void> {
  const { content, game, session } = ctx;
  const state = game.state;
  if (!state.heroes.includes(hero)) return;
  hero.xp += Math.round(xp * (1 + skillBonus(content, hero, "learning") / 100));
  while (hero.xp >= xpForLevel(content, hero.level)) {
    hero.level++;
    hero.skillPoints += content.skills.pointsPerLevel;
    const stats = [...PRIMARY_STATS];
    const first = stats.splice(randomInt(Math.random, 0, 3), 1)[0] as PrimaryStat;
    const second = stats[randomInt(Math.random, 0, 2)] as PrimaryStat;
    if (session.isLocal(state, hero.owner)) {
      const pick = await ctx.ui.choose({
        title: `${hero.name} reaches level ${hero.level}`,
        body: [
          "Battle has taught your hero something. Raise a primary skill, then spend your skill points in the skill tree.",
        ],
        choices: [
          { label: `+1 ${STAT_LABEL[first]}`, tone: "primary" },
          { label: `+1 ${STAT_LABEL[second]}`, tone: "primary" },
        ],
        image: content.heroes[hero.id]?.icon ?? null,
      });
      hero[pick === 0 ? first : second]++;
      await ctx.ui.openSkills(hero);
    } else {
      hero[Math.random() < 0.5 ? first : second]++;
      learnRandomSkills(ctx, hero);
    }
    hero.mana = Math.min(maxMana(content, hero), hero.mana + 5);
  }
  game.commit();
}

export function learnRandomSkills(ctx: Context, hero: Hero): void {
  while (hero.skillPoints > 0) {
    const options = learnableSkills(ctx.content, hero);
    const pick = options[randomInt(Math.random, 0, options.length - 1)];
    if (!pick) return;
    hero.skills.push(pick.id);
    hero.skillPoints--;
  }
}
