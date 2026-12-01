import type { PlayerId } from "../model/state";
import { hexToRgb, type Rgb } from "./gl/renderer";

/**
 * Canvas colours come from the same CSS custom properties as the DOM (styles/tokens.css),
 * so re-theming the game means editing one file.
 */
const css = (name: string, fallback: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

export interface CanvasTheme {
  players: string[];
  neutral: string;
  accent: string;
  danger: string;
  mapBackground: Rgb;
  battleBackground: Rgb;
  fontUi: string;
}

let cached: CanvasTheme | null = null;

export function canvasTheme(): CanvasTheme {
  cached ??= {
    players: [
      css("--player-0", "#5b9cf0"),
      css("--player-1", "#ec6352"),
      css("--player-2", "#7fcf7a"),
      css("--player-3", "#c08af0"),
    ],
    neutral: css("--neutral", "#a8a29a"),
    accent: css("--accent", "#e2bb68"),
    danger: css("--danger", "#ec6352"),
    mapBackground: hexToRgb(css("--map-void", "#0d0b0a")),
    battleBackground: hexToRgb(css("--map-void", "#0d0b0a")),
    fontUi: css("--font-ui", "Inter, system-ui, sans-serif"),
  };
  return cached;
}

export const playerColor = (player: PlayerId | null): string =>
  player === null
    ? canvasTheme().neutral
    : (canvasTheme().players[player] ?? canvasTheme().neutral);
