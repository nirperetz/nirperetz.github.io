import { cx, h, mount } from "../../core/dom";
import { button, formatNumber, icon } from "../ui/components";

export interface EndingProps {
  victory: boolean;
  title: string;
  subtitle: string;
  /** A light-hearted line for the occasion. */
  quip: string;
  /** The player's colour, for banners. */
  color: string;
  crest: string;
  heroes: { name: string; portrait: string | null }[];
  stats: { label: string; value: number | string }[];
}

const reducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The end of a campaign: a celebration with fireworks and confetti, or a rainy, thundery
 * defeat with a drooping banner. Resolves when the player leaves for the lobby.
 */
export class EndingView {
  readonly el = h("div", {
    class: "screen ending",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "End of the campaign",
  });
  #frame = 0;

  show(host: HTMLElement, p: EndingProps): Promise<void> {
    return new Promise((resolve) => {
      const canvas = h("canvas", { class: "ending__sky", "aria-hidden": "true" });
      const letters = [...p.title].map((ch, i) =>
        h("span", { class: "ending__letter", style: { "--i": String(i) } }, ch === " " ? " " : ch),
      );
      const leave = button("Back to the lobby", {
        tone: "primary",
        size: "lg",
        onClick: () => {
          cancelAnimationFrame(this.#frame);
          this.el.remove();
          resolve();
        },
      });
      this.el.className = cx("screen ending", p.victory ? "ending--victory" : "ending--defeat");
      this.el.style.setProperty("--player", p.color);
      mount(
        this.el,
        canvas,
        h("div", { class: "ending__rays", "aria-hidden": "true" }),
        h(
          "div",
          { class: "ending__banners", "aria-hidden": "true" },
          [0, 1].map((side) =>
            h(
              "div",
              { class: cx("ending__banner", side ? "ending__banner--right" : null) },
              h("span", { class: "ending__pole" }),
              h(
                "span",
                { class: "ending__cloth" },
                h("img", { class: "ending__crest", src: p.crest, alt: "" }),
              ),
            ),
          ),
        ),
        h(
          "div",
          { class: "ending__content" },
          h(
            "p",
            { class: "eyebrow ending__eyebrow" },
            p.victory ? "The Vale rejoices" : "The banners fall",
          ),
          h("h1", { class: "ending__title", "aria-label": p.title }, letters),
          h("p", { class: "ending__subtitle" }, p.subtitle),
          h(
            "div",
            { class: "ending__heroes" },
            p.heroes.map((hero, i) =>
              h(
                "figure",
                { class: "ending__hero", style: { "--i": String(i) } },
                icon(hero.portrait, hero.name, "ending__face"),
                h("figcaption", null, hero.name),
              ),
            ),
          ),
          h("p", { class: "ending__quip" }, p.quip),
          h(
            "dl",
            { class: "ending__stats" },
            p.stats.map((s, i) =>
              h(
                "div",
                { class: "ending__stat", style: { "--i": String(i) } },
                h("dt", null, s.label),
                h("dd", null, typeof s.value === "number" ? formatNumber(s.value) : s.value),
              ),
            ),
          ),
          leave,
        ),
      );
      host.appendChild(this.el);
      if (!reducedMotion()) this.#animate(canvas, p.victory);
      leave.focus();
    });
  }

  /** Fireworks and confetti for a victory; rain and lightning for a defeat. */
  #animate(canvas: HTMLCanvasElement, victory: boolean): void {
    const g = canvas.getContext("2d");
    if (!g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0;
    let hgt = 0;
    const resize = () => {
      w = canvas.clientWidth;
      hgt = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(hgt * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    type Bit = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      max: number;
      color: string;
      size: number;
      spin: number;
      kind: "spark" | "confetti" | "rain" | "rocket";
    };
    const bits: Bit[] = [];
    const palette = ["#f6e2ad", "#e2bb68", "#ec6352", "#5b9cf0", "#7fcf7a", "#a98bf0", "#fff6dc"];
    const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)] as T;
    let flash = 0;
    let last = performance.now();
    let nextRocket = 0;
    let nextBolt = 1.2;
    let time = 0;

    const burst = (x: number, y: number) => {
      const color = pick(palette);
      const n = 46;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const speed = 90 + Math.random() * 140;
        bits.push({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 0,
          max: 1.1 + Math.random() * 0.6,
          color: Math.random() < 0.2 ? "#fff6dc" : color,
          size: 2 + Math.random() * 1.6,
          spin: 0,
          kind: "spark",
        });
      }
    };

    const tick = (now: number) => {
      if (!this.el.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      if (canvas.clientWidth !== w || canvas.clientHeight !== hgt) resize();
      g.clearRect(0, 0, w, hgt);

      if (victory) {
        nextRocket -= dt;
        if (nextRocket <= 0) {
          nextRocket = 0.45 + Math.random() * 0.6;
          bits.push({
            x: w * (0.15 + Math.random() * 0.7),
            y: hgt,
            vx: (Math.random() - 0.5) * 40,
            vy: -(hgt * 0.75 + Math.random() * hgt * 0.35),
            life: 0,
            max: 0.75 + Math.random() * 0.25,
            color: "#fff6dc",
            size: 2.5,
            spin: 0,
            kind: "rocket",
          });
        }
        for (let i = 0; i < 3; i++)
          bits.push({
            x: Math.random() * w,
            y: -10,
            vx: (Math.random() - 0.5) * 40,
            vy: 60 + Math.random() * 80,
            life: 0,
            max: hgt / 60 + 2,
            color: pick(palette),
            size: 4 + Math.random() * 5,
            spin: Math.random() * Math.PI,
            kind: "confetti",
          });
      } else {
        for (let i = 0; i < 6; i++)
          bits.push({
            x: Math.random() * (w + 200) - 100,
            y: -20,
            vx: -120,
            vy: 700 + Math.random() * 300,
            life: 0,
            max: 2,
            color: "rgba(170,190,220,.45)",
            size: 1,
            spin: 0,
            kind: "rain",
          });
        nextBolt -= dt;
        if (nextBolt <= 0) {
          nextBolt = 2.5 + Math.random() * 3.5;
          flash = 1;
        }
      }

      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i] as Bit;
        b.life += dt;
        if (b.kind === "spark") {
          b.vy += 120 * dt;
          b.vx *= 0.985;
          b.vy *= 0.985;
        } else if (b.kind === "rocket") b.vy += hgt * 0.6 * dt;
        else if (b.kind === "confetti") {
          b.spin += dt * 4;
          b.vx += Math.sin(time * 2 + b.y * 0.02) * 6 * dt;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.life >= b.max || b.y > hgt + 40) {
          if (b.kind === "rocket") burst(b.x, b.y);
          bits.splice(i, 1);
          continue;
        }
        const fade = b.kind === "spark" ? 1 - b.life / b.max : 1;
        g.globalAlpha = Math.max(0, fade);
        g.fillStyle = b.color;
        g.strokeStyle = b.color;
        if (b.kind === "confetti") {
          g.save();
          g.translate(b.x, b.y);
          g.rotate(b.spin);
          g.scale(1, Math.cos(b.spin * 1.7));
          g.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
          g.restore();
        } else if (b.kind === "rain") {
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(b.x, b.y);
          g.lineTo(b.x + b.vx * 0.02, b.y + b.vy * 0.02);
          g.stroke();
        } else {
          g.beginPath();
          g.arc(b.x, b.y, b.size, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalAlpha = 1;
      if (flash > 0) {
        g.fillStyle = `rgba(220,230,255,${flash * 0.55})`;
        g.fillRect(0, 0, w, hgt);
        flash = Math.max(0, flash - dt * 3.2);
      }
      this.#frame = requestAnimationFrame(tick);
    };
    this.#frame = requestAnimationFrame(tick);
  }
}
