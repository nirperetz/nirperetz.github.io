import { h, mount } from "../src/core/dom";
import { BUILDING_GLYPHS, buildingIcon } from "./building-icons";
import { CLIP_SPECS, type ClipName } from "./clips";
import type { Look } from "./look";
import { animatedPng, indexedPng } from "./png";
import { type Forged, forge, PORTRAIT_DELAY, renderPortraitFrames } from "./sheet";
import { skillIcon, spellIcon } from "./skill-icons";
import "./forge.css";

/**
 * The forge: paints every character's sprite sheet, banner mask and icon from its `look` in the
 * data files, previews them next to the current art, and saves them into public/ (dev only).
 * Edit a look in public/data, reload this page, compare, save.
 *
 * In the console: `forge.save("lancer")`, `forge.saveMany([...])`, `forge.saveAll()`,
 * `forge.saveBuildingIcons()`.
 */

interface RawUnit {
  name: string;
  shots: number;
  look?: Look | null;
  animation?: { sheet?: string } | null;
}
interface RawHero {
  name: string;
  faction: string;
  look?: Look | null;
  animation?: { sheet?: string } | null;
}
interface RawFaction {
  name: string;
  heraldry?: { field?: string } | null;
  units: string[];
  heroes: string[];
  heroLook?: Look | null;
}

interface Entry {
  id: string;
  name: string;
  kind: "unit" | "hero";
  faction: string;
  look: Look;
  ranged: boolean;
  caster: boolean;
  current: string | null;
  /** Heroes: the faction colour behind their portrait. */
  backdrop: string;
}

const json = async <T>(path: string): Promise<T> => (await fetch(path)).json() as Promise<T>;

async function loadEntries(): Promise<Entry[]> {
  const [units, heroes, factions] = await Promise.all([
    json<Record<string, RawUnit>>("data/units.json"),
    json<Record<string, RawHero>>("data/heroes.json"),
    json<Record<string, RawFaction>>("data/factions.json"),
  ]);
  const factionOf = new Map<string, string>();
  for (const [fid, f] of Object.entries(factions)) for (const u of f.units) factionOf.set(u, fid);
  const entries: Entry[] = [];
  for (const [id, hero] of Object.entries(heroes)) {
    const base = factions[hero.faction]?.heroLook ?? {};
    entries.push({
      id,
      name: hero.name,
      kind: "hero",
      faction: hero.faction,
      look: { ...base, ...(hero.look ?? {}), weapon: hero.look?.weapon ?? base.weapon ?? "banner" },
      ranged: false,
      caster: true,
      current: hero.animation?.sheet ?? null,
      backdrop: factions[hero.faction]?.heraldry?.field ?? "#5a4a3a",
    });
  }
  for (const [id, unit] of Object.entries(units)) {
    if (!unit.look) continue;
    entries.push({
      id,
      name: unit.name,
      kind: "unit",
      faction: factionOf.get(id) ?? "neutral",
      look: unit.look,
      ranged: unit.shots > 0,
      caster: unit.look.weapon === "staff",
      current: unit.animation?.sheet ?? null,
      backdrop: "#5a4a3a",
    });
  }
  return entries;
}

const paths = (e: Entry) => {
  const dir = e.kind === "hero" ? "heroes" : "units";
  return {
    sheet: `assets/${dir}/${e.id}.png`,
    mask: e.kind === "hero" ? `assets/heroes/${e.id}.flag.png` : null,
    icon: `assets/icons/${dir}/${e.id}.png`,
    portrait: e.kind === "hero" ? `assets/portraits/${e.id}.png` : null,
  };
};

const forged = new Map<string, Forged>();
function forgeEntry(e: Entry): Forged {
  let f = forged.get(e.id);
  if (!f) {
    f = forge(e.look, { ranged: e.ranged, caster: e.caster, banner: e.kind === "hero" });
    forged.set(e.id, f);
  }
  return f;
}

async function upload(path: string, canvas: HTMLCanvasElement): Promise<void> {
  await uploadBlob(path, await indexedPng(canvas));
}

async function uploadBlob(path: string, blob: Blob): Promise<void> {
  const res = await fetch(`/__forge/file?path=${encodeURIComponent(path)}`, {
    method: "POST",
    body: blob,
  });
  if (!res.ok) throw new Error(await res.text());
}

async function save(e: Entry): Promise<void> {
  const f = forgeEntry(e);
  const p = paths(e);
  await upload(p.sheet, f.sheet);
  if (p.mask && f.mask) await upload(p.mask, f.mask);
  await upload(p.icon, f.icon);
  if (p.portrait)
    await uploadBlob(
      p.portrait,
      await animatedPng(renderPortraitFrames(e.look, e.backdrop), PORTRAIT_DELAY),
    );
  const animation = { sheet: p.sheet, ...(p.mask ? { mask: p.mask } : {}), ...f.animation };
  const res = await fetch("/__forge/entry", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      file: e.kind === "hero" ? "heroes" : "units",
      id: e.id,
      patch: { animation, icon: p.icon, ...(p.portrait ? { portrait: p.portrait } : {}) },
    }),
  });
  if (!res.ok) throw new Error(await res.text());
}

// ---------------------------------------------------------------- page

const PREVIEW = 132;

function clipPreview(frames: HTMLCanvasElement[], clip: ClipName): HTMLElement {
  const canvas = h("canvas", { width: PREVIEW, height: PREVIEW });
  const g = canvas.getContext("2d");
  const spec = CLIP_SPECS[clip];
  const started = performance.now();
  const tick = () => {
    if (!canvas.isConnected) return;
    const n = Math.floor(((performance.now() - started) / 1000) * spec.fps);
    const i = spec.loop ? n % frames.length : Math.min(n % (frames.length + 6), frames.length - 1);
    const frame = frames[i];
    if (g && frame) {
      g.clearRect(0, 0, PREVIEW, PREVIEW);
      g.drawImage(frame, 0, 0, PREVIEW, PREVIEW);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return h("figure", { class: "clip" }, canvas, h("figcaption", null, clip));
}

function currentPreview(src: string | null): HTMLElement {
  if (!src) return h("p", { class: "muted" }, "No sheet yet.");
  const canvas = h("canvas", { width: PREVIEW, height: PREVIEW });
  const img = new Image();
  img.onload = () =>
    canvas.getContext("2d")?.drawImage(img, 0, 0, 192, 192, 0, 0, PREVIEW, PREVIEW);
  img.src = `${src}?t=${Date.now()}`;
  return h("figure", { class: "clip" }, canvas, h("figcaption", null, "current"));
}

function detail(e: Entry, status: HTMLElement): HTMLElement {
  const f = forgeEntry(e);
  const onSave = async () => {
    status.textContent = `Saving ${e.name}…`;
    try {
      await save(e);
      status.textContent = `Saved ${e.name}. Reload the game to see it.`;
    } catch (error) {
      status.textContent = `Could not save: ${String(error)}`;
    }
  };
  return h(
    "section",
    { class: "detail" },
    h(
      "header",
      null,
      h("img", { class: "icon", src: f.icon.toDataURL(), alt: "" }),
      h("div", null, h("h2", null, e.name), h("p", { class: "muted" }, `${e.kind} · ${e.id}`)),
      h("button", { class: "primary", onClick: onSave }, "Save sheet, icon and data"),
    ),
    h(
      "div",
      { class: "clips" },
      currentPreview(e.current),
      Object.entries(f.frames).map(([clip, frames]) => clipPreview(frames, clip as ClipName)),
    ),
    h("details", null, h("summary", null, "Look"), h("pre", null, JSON.stringify(e.look, null, 2))),
  );
}

async function main(): Promise<void> {
  const root = document.getElementById("forge");
  if (!root) return;
  const entries = await loadEntries();
  const status = h("p", { class: "status" }, "Pick a character.");
  const stage = h("main", null);
  const show = (e: Entry) => mount(stage, detail(e, status));
  const groups = new Map<string, Entry[]>();
  for (const e of entries) groups.set(e.faction, [...(groups.get(e.faction) ?? []), e]);
  mount(
    root,
    h(
      "aside",
      null,
      h("h1", null, "Forge"),
      status,
      [...groups].map(([faction, list]) =>
        h(
          "nav",
          null,
          h("h3", null, faction),
          list.map((e) => h("button", { onClick: () => show(e) }, e.name)),
        ),
      ),
    ),
    stage,
  );
  const first = entries[0];
  if (first) show(first);

  const byId = (id: string) => {
    const e = entries.find((x) => x.id === id);
    if (!e) throw new Error(`unknown id ${id}`);
    return e;
  };
  Object.assign(window, {
    forge: {
      entries,
      show: (id: string) => show(byId(id)),
      save: (id: string) => save(byId(id)),
      saveMany: async (ids: string[]) => {
        for (const id of ids) await save(byId(id));
      },
      /** Icons for every skill and spell that names a `glyph` in the data, plus the riddle icon. */
      saveSkillIcons: async () => {
        type Node = { id: string; branch: string; glyph?: string; hidden?: boolean };
        const skills = await json<{
          branchColors: Record<string, string>;
          trees: Record<string, { nodes: Node[] }>;
        }>("data/skills.json");
        const spells =
          await json<Record<string, { color?: string; glyph?: string }>>("data/spells.json");
        const done = new Set<string>();
        for (const tree of Object.values(skills.trees))
          for (const n of tree.nodes) {
            if (!n.glyph || done.has(n.id)) continue;
            done.add(n.id);
            const color = skills.branchColors[n.branch] ?? "#5a4a3a";
            await upload(`assets/icons/skills/${n.id}.png`, skillIcon(color, n.glyph));
          }
        await upload(
          "assets/icons/skills/secret.png",
          skillIcon(skills.branchColors.Secrets ?? "#5b3a8a", "question"),
        );
        for (const [id, s] of Object.entries(spells))
          if (s.glyph)
            await upload(`assets/icons/spells/${id}.png`, spellIcon(s.color ?? "#5a4a3a", s.glyph));
        return done.size;
      },
      saveBuildingIcons: async () => {
        for (const [id, glyph] of Object.entries(BUILDING_GLYPHS))
          await upload(`assets/icons/buildings/${id}.png`, buildingIcon(glyph));
      },
      saveAll: async () => {
        for (const e of entries) await save(e);
      },
    },
  });
}

void main();
