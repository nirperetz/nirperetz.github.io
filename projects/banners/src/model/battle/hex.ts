/** Offset-row hex grid ("odd-r"): odd rows are shifted half a hex to the right. */

export interface Hex {
  col: number;
  row: number;
}

export const hexKey = (columns: number, col: number, row: number): number => row * columns + col;

export const hexFromKey = (columns: number, key: number): Hex => ({
  col: key % columns,
  row: Math.floor(key / columns),
});

const ODD = [
  [1, 0],
  [-1, 0],
  [1, -1],
  [0, -1],
  [1, 1],
  [0, 1],
] as const;
const EVEN = [
  [1, 0],
  [-1, 0],
  [0, -1],
  [-1, -1],
  [0, 1],
  [-1, 1],
] as const;

export function hexNeighbors(columns: number, rows: number, col: number, row: number): Hex[] {
  return (row & 1 ? ODD : EVEN)
    .map(([dc, dr]) => ({ col: col + dc, row: row + dr }))
    .filter((h) => h.col >= 0 && h.row >= 0 && h.col < columns && h.row < rows);
}

/** Steps between two hexes. */
export function hexDistance(a: Hex, b: Hex): number {
  const ax = a.col - (a.row - (a.row & 1)) / 2;
  const bx = b.col - (b.row - (b.row & 1)) / 2;
  const ay = -ax - a.row;
  const by = -bx - b.row;
  return Math.max(Math.abs(ax - bx), Math.abs(a.row - b.row), Math.abs(ay - by));
}
