import type { Content } from "../content/types";
import type { Army } from "../model/state";
import { shieldDataUrl } from "../view/art/heraldry";
import type { SlotView } from "../view/ui/components";

/** Small view-model builders shared by mediators. */

export const crestOf = (content: Content, faction: string): string => {
  const arms = content.factions[faction]?.heraldry ?? {
    field: "#777777",
    charge: null,
    tincture: "#e2bd57",
  };
  return shieldDataUrl(arms);
};

export const portraitOf = (content: Content, heroId: string): string | null =>
  content.heroes[heroId]?.portrait ?? content.heroes[heroId]?.icon ?? null;

export const slotsOf = (content: Content, army: Army): (SlotView | null)[] =>
  army.map((stack) => {
    if (!stack) return null;
    const unit = content.units[stack.unit];
    return { icon: unit?.icon ?? null, name: unit?.name ?? stack.unit, count: stack.count };
  });

/** Schedules one call per animation frame however often it is requested. */
export function frameScheduler(run: () => void): () => void {
  let queued = false;
  return () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      run();
    });
  };
}

/** True while the user is typing, so keyboard shortcuts stay out of the way. */
export const isTyping = (e: KeyboardEvent): boolean => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
};
