/// <reference types="node" />
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadContent } from "../src/content/load";
import type { Content } from "../src/content/types";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));

/** Loads the real game data from public/ by serving fetch() from disk. */
export async function realContent(): Promise<Content> {
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const path = String(input).replace(/^\.\//, "");
    try {
      return new Response(await readFile(PUBLIC + path));
    } catch {
      return new Response(null, { status: 404 });
    }
  }) as typeof fetch;
  try {
    return await loadContent("./");
  } finally {
    globalThis.fetch = original;
  }
}
