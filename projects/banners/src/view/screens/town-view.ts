import type { ResourceId, Resources } from "../../content/types";
import { cx, h, mount } from "../../core/dom";
import { Signal } from "../../core/signal";
import type { Trade } from "../../model/rules/economy";
import {
  armyRow,
  button,
  cost,
  formatNumber,
  icon,
  resourceChip,
  type SlotView,
  sectionTitle,
  stepper,
  tag,
} from "../ui/components";

export interface RecruitOption {
  tier: number;
  name: string;
  dwelling: string;
  icon: string | null;
  stats: string;
  price: number;
  available: number;
  affordable: number;
  traits: string[];
  /** The dwelling is upgraded: this many of the old troops here can still be upgraded. */
  upgrade: { from: string; count: number; price: number; affordable: number } | null;
  /** Not upgraded yet: what the upgrade would bring. */
  upgradeTo: string | null;
}

export type BuildingStatus = "built" | "available" | "builtToday" | "requires" | "cost";

export interface BuildingOption {
  id: string;
  name: string;
  description: string;
  icon: string | null;
  price: Resources;
  status: BuildingStatus;
  requirement: string | null;
  unique: boolean;
}

export interface TavernHero {
  id: string;
  name: string;
  title: string;
  portrait: string | null;
  specialty: string | null;
}

export interface TownProps {
  name: string;
  faction: string;
  crest: string;
  panorama: HTMLCanvasElement;
  visitor: string | null;
  income: number;
  builtToday: boolean;
  purse: Resources;
  icons: Partial<Record<ResourceId, string>>;
  recruits: RecruitOption[];
  buildings: BuildingOption[];
  market: { trade: Trade; label: string; enabled: boolean }[] | null;
  garrison: (SlotView | null)[];
  heroArmy: (SlotView | null)[] | null;
  tavern: {
    price: number;
    /** Why no one can be hired right now, or null. */
    blocker: string | null;
    count: string;
    heroes: TavernHero[];
  };
  canTakeGarrison: boolean;
  canLeaveArmy: boolean;
  /** False when it is not this player's turn: everything is read-only. */
  interactive: boolean;
}

/** A town: panorama, recruitment, construction, market and armies. */
export class TownView {
  readonly close = new Signal<void>();
  readonly recruit = new Signal<{ tier: number; count: number }>();
  readonly upgrade = new Signal<number>();
  readonly build = new Signal<string>();
  readonly trade = new Signal<Trade>();
  readonly hire = new Signal<string>();
  readonly garrisonToHero = new Signal<void>();
  readonly heroToGarrison = new Signal<void>();

  readonly el = h("div", { class: "screen town", role: "dialog", "aria-modal": "true" });
  readonly #counts = new Map<number, number>();
  #scroll = 0;

  render(p: TownProps): void {
    const body = this.el.querySelector(".town__body");
    if (body) this.#scroll = body.scrollTop;
    const canvas = p.panorama;
    canvas.classList.add("town__panorama");
    mount(
      this.el,
      h(
        "header",
        { class: "town__hero" },
        canvas,
        h("div", { class: "town__shade" }),
        h(
          "div",
          { class: "town__heading" },
          h("img", { class: "town__crest", src: p.crest, alt: "" }),
          h(
            "div",
            null,
            h("p", { class: "eyebrow" }, p.faction),
            h("h2", { class: "town__name" }, p.name),
            h(
              "p",
              { class: "town__sub" },
              `${p.visitor ? `${p.visitor} is in town — recruits join the hero.` : "No hero in town — recruits stay in the garrison."} Income ${formatNumber(p.income)} gold a day.`,
            ),
          ),
        ),
        h(
          "div",
          { class: "town__bar" },
          h(
            "div",
            { class: "treasury" },
            (["gold", "wood", "ore"] as const).map((r) =>
              resourceChip(r, p.icons[r] ?? null, p.purse[r]),
            ),
          ),
          button("Leave town", {
            tone: "secondary",
            shortcut: "Esc",
            onClick: () => this.close.dispatch(),
          }),
        ),
      ),
      h(
        "div",
        { class: "town__body" },
        h(
          "div",
          { class: "town__grid" },
          h(
            "section",
            { class: "town__recruit" },
            sectionTitle("Recruit", p.recruits.length ? null : tag("No dwellings yet")),
            h(
              "div",
              { class: "recruit-list" },
              p.recruits.map((r) => this.#recruitCard(r, p.interactive)),
            ),
          ),
          h(
            "aside",
            { class: "town__side" },
            h(
              "section",
              { class: "card" },
              sectionTitle("Armies"),
              h("h4", { class: "eyebrow" }, "Garrison"),
              armyRow(p.garrison),
              p.heroArmy
                ? [
                    h("h4", { class: "eyebrow town__army-label" }, p.visitor ?? "Hero"),
                    armyRow(p.heroArmy),
                  ]
                : null,
              h(
                "div",
                { class: "card__actions" },
                p.canTakeGarrison
                  ? button("Garrison → hero", {
                      tone: "secondary",
                      size: "sm",
                      disabled: !p.interactive,
                      onClick: () => this.garrisonToHero.dispatch(),
                    })
                  : null,
                p.canLeaveArmy
                  ? button("Hero → garrison", {
                      tone: "ghost",
                      size: "sm",
                      disabled: !p.interactive,
                      onClick: () => this.heroToGarrison.dispatch(),
                    })
                  : null,
              ),
            ),
            this.#tavern(p),
            p.market
              ? h(
                  "section",
                  { class: "card" },
                  sectionTitle("Marketplace"),
                  h(
                    "div",
                    { class: "market" },
                    p.market.map((m) =>
                      button(m.label, {
                        tone: "ghost",
                        size: "sm",
                        disabled: !m.enabled || !p.interactive,
                        onClick: () => this.trade.dispatch(m.trade),
                      }),
                    ),
                  ),
                )
              : null,
          ),
        ),
        h(
          "section",
          { class: "town__build" },
          sectionTitle(
            "Build",
            p.builtToday ? tag("Already built today", "accent") : tag("One building a day"),
          ),
          h(
            "div",
            { class: "build-grid" },
            p.buildings.map((b) => this.#buildingCard(b, p)),
          ),
        ),
      ),
    );
    const newBody = this.el.querySelector(".town__body");
    if (newBody) newBody.scrollTop = this.#scroll;
  }

  #recruitCard(r: RecruitOption, interactive: boolean): HTMLElement {
    const chosen = Math.min(this.#counts.get(r.tier) ?? r.affordable, r.affordable);
    let count = chosen;
    const total = h("span", { class: "recruit__total" }, `${formatNumber(count * r.price)} gold`);
    const recruit = button("Recruit", {
      tone: "primary",
      size: "sm",
      disabled: !interactive || r.affordable === 0,
      onClick: () => {
        this.#counts.delete(r.tier);
        if (count > 0) this.recruit.dispatch({ tier: r.tier, count });
      },
    });
    return h(
      "article",
      { class: cx("recruit", r.available === 0 && "is-empty") },
      h("div", { class: "recruit__art" }, icon(r.icon, r.name, "recruit__icon")),
      h(
        "div",
        { class: "recruit__info" },
        h(
          "div",
          { class: "recruit__name" },
          r.name,
          r.traits.map((t) => tag(t, "accent")),
        ),
        h("div", { class: "recruit__dwelling" }, r.dwelling),
        h("div", { class: "recruit__stats" }, r.stats),
        r.upgrade
          ? h(
              "div",
              { class: "recruit__upgrade" },
              h(
                "span",
                null,
                `${formatNumber(r.upgrade.count)} ${r.upgrade.from.toLowerCase()} here · ${formatNumber(r.upgrade.price)} gold each to upgrade`,
              ),
              button(
                r.upgrade.affordable < r.upgrade.count
                  ? `Upgrade ${formatNumber(r.upgrade.affordable)}`
                  : "Upgrade all",
                {
                  tone: "accent",
                  size: "sm",
                  disabled: !interactive || r.upgrade.affordable === 0,
                  onClick: () => this.upgrade.dispatch(r.tier),
                },
              ),
            )
          : r.upgradeTo
            ? h(
                "div",
                { class: "recruit__next muted" },
                `Upgrade the dwelling to train ${r.upgradeTo}`,
              )
            : null,
      ),
      h(
        "div",
        { class: "recruit__stock" },
        h("span", { class: "recruit__available" }, formatNumber(r.available)),
        h("span", { class: "muted" }, "available"),
        h("span", { class: "recruit__price" }, `${formatNumber(r.price)} gold each`),
      ),
      h(
        "div",
        { class: "recruit__order" },
        stepper(chosen, r.affordable, (n) => {
          count = n;
          this.#counts.set(r.tier, n);
          total.textContent = `${formatNumber(n * r.price)} gold`;
          recruit.disabled = !interactive || n === 0;
        }),
        h("div", { class: "recruit__confirm" }, total, recruit),
      ),
    );
  }

  #buildingCard(b: BuildingOption, p: TownProps): HTMLElement {
    const status =
      b.status === "built"
        ? tag("Built", "success")
        : b.status === "requires"
          ? tag(`Needs ${b.requirement}`, "muted")
          : b.status === "builtToday"
            ? tag("Tomorrow", "muted")
            : null;
    return h(
      "article",
      { class: cx("building", `building--${b.status}`, b.unique && "building--unique") },
      h("div", { class: "building__art" }, icon(b.icon, b.name, "building__icon")),
      h(
        "div",
        { class: "building__info" },
        h("div", { class: "building__name" }, b.name, b.unique ? tag("Unique", "accent") : null),
        h("p", { class: "building__desc" }, b.description),
        h(
          "div",
          { class: "building__foot" },
          b.status === "built" ? null : cost(b.price, p.icons, p.purse),
          status,
          b.status === "available" || b.status === "cost"
            ? button("Build", {
                tone: "primary",
                size: "sm",
                disabled: b.status !== "available" || !p.interactive,
                onClick: () => this.build.dispatch(b.id),
              })
            : null,
        ),
      ),
    );
  }

  #tavern(p: TownProps): HTMLElement {
    const t = p.tavern;
    return h(
      "section",
      { class: "card tavern" },
      sectionTitle("Tavern", tag(t.count, "muted")),
      h(
        "p",
        { class: "muted tavern__note" },
        t.blocker ?? `Heroes for hire this week · ${formatNumber(t.price)} gold each`,
      ),
      t.heroes.length
        ? h(
            "ul",
            { class: "tavern__list" },
            t.heroes.map((hero) =>
              h(
                "li",
                { class: "tavern__hero" },
                icon(hero.portrait, hero.name, "tavern__face"),
                h(
                  "div",
                  { class: "tavern__text" },
                  h("span", { class: "tavern__name" }, hero.name),
                  h("span", { class: "tavern__title" }, hero.title),
                  hero.specialty
                    ? h("span", { class: "tavern__specialty" }, `★ ${hero.specialty}`)
                    : null,
                ),
                button("Hire", {
                  tone: "accent",
                  size: "sm",
                  disabled: !!t.blocker || !p.interactive,
                  onClick: () => this.hire.dispatch(hero.id),
                }),
              ),
            ),
          )
        : h("p", { class: "muted" }, "No heroes are looking for work."),
    );
  }
}
