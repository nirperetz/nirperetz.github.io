#!/usr/bin/env python3
"""Joe Samos draws: one sketchbook page made with Gemini image generation,
in the hand of Nir's own drawings (the reference images).

usage:
  python3 joe_draw.py scene.json out.jpg --refs DIR [--key KEY] [--dry-run]

The key can also come from the GEMINI_API_KEY environment variable.

scene.json keys (all strings unless noted):
  date        "8 Dec 2026"
  place       real place and where Joe sits, e.g. "on the slip below the Tolcarne Inn, facing the harbour"
  view        what is in front of him, concrete, near to far
  light       today's real light and weather
  medium      "pencil" (soft 3B graphite) or "pen" (blue-black ballpoint, cross-hatched)
  mood        one line on what the day felt like (drives emphasis, not literal content)
  notes       list of 0-3 very short lowercase margin notes (the date and place are added)
  doodles     list of small margin doodles, e.g. ["a tide curve", "a spiral"]
  attempt     int, bump it to get a different drawing of the same scene

Writes out.jpg (1080x1350, Instagram 4:5) and out.json (what was asked, which model answered).
Exit code 0 = drawn, 2 = Gemini unreachable / refused (Joe simply doesn't draw today).
"""
import argparse, base64, glob, io, json, os, sys, time, urllib.request, urllib.error

MODELS = [  # best first; the first one that answers wins
    "gemini-3-pro-image",
    "gemini-3-pro-image-preview",
    "gemini-3.1-flash-image",
    "gemini-3.1-flash-image-preview",
    "gemini-2.5-flash-image",
]
API = "https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent"

STYLE = """You are drawing one page of a working artist's sketchbook, by hand.
The attached images are pages from the SAME artist's real sketchbook. Study them and draw in exactly this hand:
- the line: fast, confident, searching contour lines, often gone over two or three times; lines that overshoot and are left in
- the tone: dense, nervous cross-hatching and scribble-hatching for darks, built up in layers; big areas of paper left completely empty
- the proportions: a trained animator's eye, slightly stretched and expressive, never cute, never childish, never cartoon-smooth
- the mood: melancholy, quiet, a little surreal at the edges (small odd marks, a stray doodle that drifts in)
- unfinished edges: forms dissolve into loose lines toward the page edge
This is a skilled artist who has drawn every day since childhood. It must look drawn by a real hand on real paper, not generated: no digital smoothness, no symmetry, no perfect perspective, no fake grain filters.

PAPER: a photo, taken from straight above, of one lined notebook page (pale grey-blue ruled lines, slightly off-white warm paper), soft uneven indoor light, very slight page curve. Only the page fills the frame: no hands, no desk, no pens visible.
"""

MEDIUM = {
    "pencil": "MEDIUM: soft 3B graphite pencil only. Grey, smudgy darks, a little shine in the heaviest areas, a thumb-smudge here and there. No colour at all.",
    "pen": "MEDIUM: a cheap blue-black ballpoint pen only, cross-hatched, with the slight shine and pressure dents of ballpoint. At most one small accent in a deeper blue ballpoint. No other colour.",
}

RULES = """HARD RULES:
- Draw from life: only what is described as in view, from where the artist sits. A real observed place, not a postcard composition.
- No faces of real people. People only small, from behind or in silhouette, or a stranger reduced to a few lines. Never a recognisable person.
- No logos, shop signs, boat names or registration numbers. No copied paintings or famous artworks.
- Handwriting: at most {n_notes} tiny notes in the margins, in a quick, slightly slanted, real person's handwriting (lowercase, ballpoint or pencil), spelled exactly as given and nothing else. No title, no signature except a tiny "JS" with a small crossed-out circle (∅) in the bottom right corner.
- Composition: portrait page, the drawing sits loosely off-centre, at least a third of the page left as empty paper.
"""


def build_prompt(sc):
    notes = [sc.get("date", "")] + list(sc.get("notes", []))[:3]
    notes = [n for n in notes if n]
    doodles = sc.get("doodles", [])
    medium = sc.get("medium", "pencil")
    parts = [STYLE, MEDIUM.get(medium, MEDIUM["pencil"])]
    parts.append("WHAT TO DRAW TODAY:")
    parts.append(f"- Where the artist sits: {sc['place']}")
    parts.append(f"- In view: {sc['view']}")
    if sc.get("light"):
        parts.append(f"- Light and weather: {sc['light']}")
    if sc.get("mood"):
        parts.append(f"- What the day felt like (let it decide what gets the dark hatching and what is left empty): {sc['mood']}")
    if notes:
        parts.append("- Margin notes, exactly these words: " + " | ".join(f'"{n}"' for n in notes))
    if doodles:
        parts.append("- Small margin doodles: " + ", ".join(doodles))
    parts.append(RULES.format(n_notes=len(notes)))
    if sc.get("attempt"):
        parts.append(f"(variation {sc['attempt']}: a different take on the same view)")
    return "\n".join(parts)


def load_refs(d):
    out = []
    for f in sorted(glob.glob(os.path.join(d, "*.jp*g")) + glob.glob(os.path.join(d, "*.png")))[:8]:
        mt = "image/png" if f.endswith(".png") else "image/jpeg"
        out.append({"inlineData": {"mimeType": mt, "data": base64.b64encode(open(f, "rb").read()).decode()}})
    return out


def call(model, key, payload, timeout=170):
    req = urllib.request.Request(API.format(m=model), data=json.dumps(payload).encode(),
                                 headers={"Content-Type": "application/json", "x-goog-api-key": key})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def first_image(resp):
    for c in resp.get("candidates", []):
        for p in (c.get("content") or {}).get("parts", []):
            d = p.get("inlineData") or p.get("inline_data")
            if d and d.get("data"):
                return base64.b64decode(d["data"])
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("scene"); ap.add_argument("out")
    ap.add_argument("--refs", required=True)
    ap.add_argument("--key", default=os.environ.get("GEMINI_API_KEY", ""))
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    sc = json.load(open(a.scene))
    prompt = build_prompt(sc)
    refs = load_refs(a.refs)
    if not refs:
        print("no reference images found in", a.refs); sys.exit(2)
    contents = [{"role": "user", "parts": refs + [{"text": prompt}]}]
    configs = [
        {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "4:5", "imageSize": "2K"}},
        {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "4:5"}},
        {"responseModalities": ["TEXT", "IMAGE"]},
    ]
    if a.dry_run:
        print(prompt); print(f"\n{len(refs)} refs, payload ~{len(json.dumps(contents))//1024} KB"); return
    if not a.key:
        print("no API key"); sys.exit(2)

    log = {"scene": sc, "prompt": prompt, "tries": []}
    img = None
    for m in MODELS:
        for cfg in configs:
            t = time.time()
            try:
                resp = call(m, a.key, {"contents": contents, "generationConfig": cfg})
                img = first_image(resp)
                why = "ok" if img else "no image: " + json.dumps(resp)[:300]
            except urllib.error.HTTPError as e:
                why = f"HTTP {e.code}: {e.read()[:300].decode(errors='replace')}"
                if "request blocked" in why or "no rule allows host" in why:
                    log["tries"].append({"model": m, "result": why}); print("network blocked:", why)
                    json.dump(log, open(os.path.splitext(a.out)[0] + ".json", "w"), indent=1)
                    sys.exit(2)
                if e.code in (401, 403) and "PERMISSION" in why.upper() and "model" not in why.lower():
                    log["tries"].append({"model": m, "result": why}); print(why); break
            except Exception as e:  # network blocked, timeout
                why = f"{type(e).__name__}: {e}"
                log["tries"].append({"model": m, "result": why})
                print(why)
                if "403" in str(e) or "tunnel" in str(e).lower() or "resolve" in str(e).lower():
                    json.dump(log, open(os.path.splitext(a.out)[0] + ".json", "w"), indent=1)
                    sys.exit(2)
                continue
            log["tries"].append({"model": m, "config": cfg, "secs": round(time.time() - t, 1), "result": why})
            print(m, why[:200])
            if img:
                log["model"] = m; break
            if why.startswith("HTTP 404"):
                break  # model not available, next model
        if img:
            break

    json.dump(log, open(os.path.splitext(a.out)[0] + ".json", "w"), indent=1)
    if not img:
        print("could not draw today"); sys.exit(2)

    from PIL import Image, ImageOps
    im = Image.open(io.BytesIO(img)).convert("RGB")
    im = ImageOps.fit(im, (1080, 1350), Image.LANCZOS)
    im.save(a.out, quality=90)
    print("drew", a.out, "with", log["model"])


if __name__ == "__main__":
    main()
