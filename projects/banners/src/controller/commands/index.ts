import type { CommandBus } from "../command-bus";
import { selectHeroCommand, travel } from "./adventure";
import { act, toggleAuto } from "./battle";
import { resumeGame, startGame } from "./game";
import { hostGame, joinGame } from "./online";
import {
  build,
  dismissStack,
  garrisonToHero,
  heroToGarrison,
  hireHero,
  learnSkill,
  recruit,
  trade,
  upgrade,
} from "./town";
import { endTurn } from "./turns";

/** The command map: one place that says which code answers which intent. */
export function mapCommands(bus: CommandBus): void {
  bus
    .map("game/start", startGame)
    .map("game/resume", resumeGame)
    .map("online/host", hostGame)
    .map("online/join", joinGame)
    .map("hero/travel", travel)
    .map("hero/select", selectHeroCommand)
    .map("hero/learn", learnSkill)
    .map("hero/dismiss", dismissStack)
    .map("turn/end", endTurn)
    .map("town/recruit", recruit)
    .map("town/upgrade", upgrade)
    .map("town/build", build)
    .map("town/trade", trade)
    .map("town/hire", hireHero)
    .map("town/garrison-to-hero", garrisonToHero)
    .map("town/hero-to-garrison", heroToGarrison)
    .map("battle/act", act)
    .map("battle/auto", toggleAuto);
}
