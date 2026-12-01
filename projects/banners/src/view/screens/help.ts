import { h } from "../../core/dom";

/** The rules, briefly. `names` are the two castles when a game is running. */
export function helpContent(names: readonly [string, string] | null): HTMLElement {
  const [blue, red] = names ?? ["the blue banner", "the red banner"];
  const section = (title: string, ...paragraphs: (string | HTMLElement)[]) =>
    h(
      "section",
      { class: "help__section" },
      h("h3", null, title),
      paragraphs.map((p) => (typeof p === "string" ? h("p", null, p) : p)),
    );
  const keys = (pairs: [string, string][]) =>
    h(
      "dl",
      { class: "keys" },
      pairs.map(([k, v]) => [h("dt", null, h("kbd", { class: "kbd" }, k)), h("dd", null, v)]),
    );
  return h(
    "div",
    { class: "help" },
    h(
      "p",
      { class: "lead" },
      `You lead ${blue}; the enemy holds ${red}. Capture their castle to win. Lose your castle and your hero, and the campaign is lost.`,
    ),
    section(
      "Adventure map",
      "Click a tile to plan a route: gold markers you reach today, red ones on later days. Click it again to ride. Drag to pan, scroll to zoom, click the minimap to jump.",
      "Gather gold, wood and ore; claim mines for daily income; open chests, drink from moonwells, learn spells at shrines and take artifacts. Wandering creatures guard the best prizes. Hover them to judge the fight.",
    ),
    section(
      "Heroes and skills",
      "Heroes level up from battle. Each level raises a primary stat and gives a skill point to spend in the skill tree: might, magic or lore.",
    ),
    section(
      "Towns",
      "Build one structure a day. Dwellings let you recruit stronger troops and refill each week. The town hall adds income; the mage guild teaches spells; each faction has two unique buildings.",
    ),
    section(
      "Battle",
      "Stacks act in order of speed. Click a highlighted hex to move, or an enemy to attack: the red hex shows where you strike from. Archers shoot from afar. Each stack strikes back once per round. Your hero can cast one spell per round.",
    ),
    section(
      "Playing together",
      "In two-player games each side takes a full turn, then presses End turn. On one device a curtain hides the map between turns. Online, host from the lobby and send your friend the link; when one attacks the other, both command their own troops.",
    ),
    section(
      "Keys",
      keys([
        ["E", "End the day or turn"],
        ["T", "Open your town"],
        ["H", "Open the hero screen"],
        ["N", "Select your next hero"],
        ["Space", "Centre on your hero"],
        ["Arrows", "Pan the map"],
        ["W · D · S · A", "Battle: wait, defend, spellbook, auto"],
      ]),
    ),
  );
}
