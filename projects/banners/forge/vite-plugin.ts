/// <reference types="node" />
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { dirname, resolve } from "node:path";
import type { Plugin } from "vite";

/**
 * Dev-server endpoints for the forge page (forge.html). They only exist under `vite dev`, so
 * the built game never contains them.
 *
 *   POST /__forge/file?path=assets/units/x.png   body: PNG bytes  → public/assets/units/x.png
 *   POST /__forge/entry  { file, id, patch }      → merges patch into public/data/<file>.json[id]
 */
export function forgeEndpoints(publicDir: string): Plugin {
  const root = resolve(publicDir);
  const inside = (path: string) => {
    const full = resolve(root, path);
    if (!full.startsWith(`${root}/`)) throw new Error(`outside public/: ${path}`);
    return full;
  };
  return {
    name: "banners-forge",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__forge/file", async (req, res) => {
        try {
          const path = new URL(req.url ?? "", "http://x").searchParams.get("path") ?? "";
          if (req.method !== "POST" || !/^assets\/[a-z0-9/_.-]+\.png$/.test(path))
            throw new Error(`bad request: ${path}`);
          const full = inside(path);
          await mkdir(dirname(full), { recursive: true });
          await writeFile(full, await body(req));
          res.end("ok");
        } catch (error) {
          res.statusCode = 400;
          res.end(String(error));
        }
      });
      server.middlewares.use("/__forge/entry", async (req, res) => {
        try {
          if (req.method !== "POST") throw new Error("POST only");
          const { file, id, patch } = JSON.parse((await body(req)).toString()) as {
            file: string;
            id: string;
            patch: Record<string, unknown>;
          };
          if (!["units", "heroes"].includes(file)) throw new Error(`bad file: ${file}`);
          const path = inside(`data/${file}.json`);
          const data = JSON.parse(await readFile(path, "utf8")) as Record<string, object>;
          const entry = data[id];
          if (!entry) throw new Error(`no ${id} in ${file}.json`);
          data[id] = { ...entry, ...patch };
          await writeFile(path, `${JSON.stringify(data, null, 2)}\n`);
          res.end("ok");
        } catch (error) {
          res.statusCode = 400;
          res.end(String(error));
        }
      });
    },
  };
}

function body(req: IncomingMessage): Promise<Buffer> {
  return new Promise((done, fail) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => done(Buffer.concat(chunks)));
    req.on("error", fail);
  });
}
