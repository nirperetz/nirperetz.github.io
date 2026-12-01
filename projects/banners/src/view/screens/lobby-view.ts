import { cx, h, mount } from "../../core/dom";
import { Signal } from "../../core/signal";
import type { PlayerId } from "../../model/state";
import { button, icon } from "../ui/components";

export interface HeroOption {
  id: string;
  name: string;
  title: string;
  bio: string;
  specialty: string | null;
  faction: string;
  factionName: string;
  castle: string;
  portrait: string | null;
  crest: string;
}

export interface LobbyProps {
  title: string;
  heroes: HeroOption[];
  picks: [string, string];
  saves: {
    ai: string | null;
    hotseat: string | null;
    online: { code: string; label: string } | null;
  };
  onlineAvailable: boolean;
  settings: {
    difficulty: string;
    mapSize: string;
    players: number;
    difficulties: { id: string; name: string; description: string }[];
    mapSizes: { id: string; name: string; detail: string }[];
  };
}

export interface LobbySettingsPatch {
  difficulty?: string;
  mapSize?: string;
  players?: number;
}

export type LobbyMode = "ai" | "hotseat";

/** The title screen: choose both banners, then how to play. */
export class LobbyView {
  readonly picked = new Signal<{ side: PlayerId; hero: string }>();
  readonly startNew = new Signal<LobbyMode>();
  readonly resume = new Signal<LobbyMode | "online">();
  readonly host = new Signal<void>();
  readonly join = new Signal<string>();
  readonly help = new Signal<void>();
  readonly settingsChanged = new Signal<LobbySettingsPatch>();

  readonly backdrop = h("canvas", { class: "lobby__backdrop", "aria-hidden": "true" });
  readonly el = h("div", { class: "screen lobby" });

  render(p: LobbyProps): void {
    const code = h("input", {
      class: "input",
      type: "text",
      placeholder: "Friend’s code",
      maxlength: "12",
      autocomplete: "off",
      "aria-label": "Game code",
    });
    mount(
      this.el,
      this.backdrop,
      h("div", { class: "lobby__veil" }),
      h(
        "div",
        { class: "lobby__content" },
        h(
          "header",
          { class: "lobby__hero" },
          h("p", { class: "eyebrow lobby__eyebrow" }, "A game of banners, castles and steel"),
          h("h1", { class: "lobby__title" }, p.title),
          h(
            "p",
            { class: "lobby__tagline" },
            "Raise your banner, gather an army and take the enemy’s castle.",
          ),
        ),
        h(
          "section",
          { class: "lobby__sides", "aria-label": "Choose your banners" },
          this.#side(0, "Blue banner", "You, or player one", p),
          h("div", { class: "lobby__versus", "aria-hidden": "true" }, "vs"),
          this.#side(1, "Red banner", "The computer, or player two", p),
        ),
        this.#settings(p),
        h(
          "section",
          { class: "lobby__modes" },
          this.#mode(
            "Against the computer",
            p.settings.players > 2
              ? `You against ${p.settings.players - 1} computer rivals. Your progress is saved in this browser.`
              : "A campaign against the AI. Your progress is saved in this browser.",
            [
              p.saves.ai
                ? button(`Continue · ${p.saves.ai}`, {
                    tone: "primary",
                    onClick: () => this.resume.dispatch("ai"),
                  })
                : null,
              button("New campaign", {
                tone: p.saves.ai ? "secondary" : "primary",
                onClick: () => this.startNew.dispatch("ai"),
              }),
            ],
          ),
          this.#mode(
            p.settings.players > 2
              ? `${p.settings.players} players, one device`
              : "Two players, one device",
            "Hot-seat. A curtain hides each side’s map between turns.",
            [
              p.saves.hotseat
                ? button(`Continue · ${p.saves.hotseat}`, {
                    tone: "primary",
                    onClick: () => this.resume.dispatch("hotseat"),
                  })
                : null,
              button("New hot-seat game", {
                tone: "secondary",
                onClick: () => this.startNew.dispatch("hotseat"),
              }),
            ],
          ),
          this.#mode(
            "Online with a friend",
            p.onlineAvailable
              ? "Host a game and send the link. Peer to peer, no account needed. Always two players."
              : "Online play is unavailable in this browser.",
            [
              p.saves.online
                ? button(`Resume ${p.saves.online.code} · ${p.saves.online.label}`, {
                    tone: "primary",
                    disabled: !p.onlineAvailable,
                    onClick: () => this.resume.dispatch("online"),
                  })
                : null,
              button("Host a game", {
                tone: "secondary",
                disabled: !p.onlineAvailable,
                onClick: () => this.host.dispatch(),
              }),
              h(
                "form",
                {
                  class: "join",
                  onSubmit: (e: SubmitEvent) => {
                    e.preventDefault();
                    const value = code.value
                      .trim()
                      .toLowerCase()
                      .replace(/[^a-z0-9]/g, "");
                    if (value) this.join.dispatch(value);
                  },
                },
                code,
                h(
                  "button",
                  { class: "btn btn--ghost", type: "submit", disabled: !p.onlineAvailable },
                  "Join",
                ),
              ),
            ],
          ),
        ),
        h(
          "footer",
          { class: "lobby__footer" },
          button("How to play", { tone: "ghost", size: "sm", onClick: () => this.help.dispatch() }),
        ),
      ),
    );
  }

  #side(side: PlayerId, label: string, who: string, p: LobbyProps): HTMLElement {
    const selected = p.heroes.find((hero) => hero.id === p.picks[side]) ?? p.heroes[0];
    const factions = [...new Set(p.heroes.map((hero) => hero.faction))];
    return h(
      "div",
      { class: cx("side-card", `side-card--${side}`) },
      h(
        "div",
        { class: "side-card__label" },
        h("span", { class: "eyebrow" }, label),
        h("span", { class: "muted" }, who),
      ),
      selected
        ? h(
            "div",
            { class: "side-card__hero" },
            icon(selected.portrait, selected.name, "side-card__portrait"),
            h(
              "div",
              { class: "side-card__text" },
              h(
                "div",
                { class: "side-card__name" },
                h("img", { class: "side-card__crest", src: selected.crest, alt: "" }),
                selected.name,
              ),
              h(
                "div",
                { class: "side-card__meta" },
                `${selected.title} of ${selected.castle} · ${selected.factionName}`,
              ),
              h("p", { class: "side-card__bio" }, selected.bio),
              selected.specialty
                ? h("p", { class: "side-card__specialty" }, `★ ${selected.specialty}`)
                : null,
            ),
          )
        : null,
      h(
        "div",
        { class: "side-card__roster", role: "radiogroup", "aria-label": `${label} hero` },
        factions.map((faction) =>
          h(
            "div",
            { class: "roster-group" },
            p.heroes
              .filter((hero) => hero.faction === faction)
              .map((hero) =>
                h(
                  "button",
                  {
                    type: "button",
                    role: "radio",
                    "aria-checked": String(hero.id === selected?.id),
                    class: cx("roster-pick", hero.id === selected?.id && "is-selected"),
                    title: `${hero.name} — ${hero.factionName}`,
                    onClick: () => this.picked.dispatch({ side, hero: hero.id }),
                  },
                  icon(hero.portrait, hero.name, "roster-pick__image"),
                ),
              ),
          ),
        ),
      ),
    );
  }

  #mode(title: string, text: string, actions: (HTMLElement | null)[]): HTMLElement {
    return h(
      "article",
      { class: "mode-card" },
      h("h3", { class: "mode-card__title" }, title),
      h("p", { class: "mode-card__text" }, text),
      h("div", { class: "mode-card__actions" }, actions),
    );
  }

  /** Difficulty, number of players and map size, as rows of choice chips. */
  #settings(p: LobbyProps): HTMLElement {
    const s = p.settings;
    const chips = <T extends string | number>(
      label: string,
      options: { value: T; name: string; title?: string }[],
      chosen: T,
      pick: (value: T) => void,
    ) =>
      h(
        "div",
        { class: "setting" },
        h("span", { class: "setting__label eyebrow" }, label),
        h(
          "div",
          { class: "setting__chips", role: "radiogroup", "aria-label": label },
          options.map((o) =>
            h(
              "button",
              {
                type: "button",
                role: "radio",
                "aria-checked": String(o.value === chosen),
                class: cx("chip-choice", o.value === chosen && "is-selected"),
                title: o.title,
                onClick: () => pick(o.value),
              },
              o.name,
            ),
          ),
        ),
      );
    const level = s.difficulties.find((d) => d.id === s.difficulty);
    const extra = s.players > 3 ? "Players 3 and 4 lead" : "Player 3 leads";
    return h(
      "section",
      { class: "lobby__settings", "aria-label": "Game settings" },
      chips(
        "Difficulty",
        s.difficulties.map((d) => ({ value: d.id, name: d.name, title: d.description })),
        s.difficulty,
        (difficulty) => this.settingsChanged.dispatch({ difficulty }),
      ),
      chips(
        "Players",
        [2, 3, 4].map((n) => ({ value: n, name: String(n) })),
        s.players,
        (players) => this.settingsChanged.dispatch({ players }),
      ),
      chips(
        "Map size",
        s.mapSizes.map((m) => ({ value: m.id, name: m.name, title: m.detail })),
        s.mapSize,
        (mapSize) => this.settingsChanged.dispatch({ mapSize }),
      ),
      h(
        "p",
        { class: "lobby__settings-note muted" },
        `${level?.description ?? ""}${s.players > 2 ? ` ${extra} a random banner.` : ""}`,
      ),
    );
  }
}
