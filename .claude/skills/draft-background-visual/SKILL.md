---
name: draft-background-visual
description: 'Author N portrait Processing background sketches (1080x1920 `.pde`) for an ace-weaver project, each in `public/backgrounds/recipe/<family>_<motif>_<palette>_portrait/`. Three families: paper, floodlight, and shader. The palette is sampled from the project''s own clips, and every sketch loops seamlessly. Starts from a local starter or from the skeletons in this file. Writes source only and renders nothing. Triggered by phrases like "draft 5 backgrounds for padel-30" or "make 3 generative backgrounds for this project". Don''t use it to render a sketch (that is `/render-background-visual`), to author the bed, or for a sketch that isn''t portrait.'
user_invocable: true
---

# /draft-background-visual

Authoring step for the background of an `ace-weaver` project. It is the drafting half of the background track in `/build-video`.

- **Produces** — N Processing sketches in the project's `public/backgrounds/recipe/`, each a seamless loop, with a palette sampled from the project's own clips.
- **After the Run** — The operator picks a winner, and `/render-background-visual` renders it with `ace-weaver background`.
- **Self-Contained** — Every fact needed to write a sketch is in this file, and the starters are working examples.

## Family

| Skill                       | Owns                                                      |
| --------------------------- | --------------------------------------------------------- |
| `/draft-background-sound`   | Authoring the `.scd` bed recipe plus its brief            |
| `/render-background-sound`  | Rendering a recipe to the 30 s bed with `ace-weaver bed`  |
| `/draft-background-visual`  | Authoring the Processing background sketches (this Skill) |
| `/render-background-visual` | Rendering a sketch with `ace-weaver background`           |
| `/draft-composition`        | Planning the scenes                                       |

This is a living-document table — add rows as new contexts are identified.

## Arguments

Argument shape: `/draft-background-visual [<amount>] [<project-folder>] [<free-form message>]`. All three positionals are optional and are told apart by content.

- **First Positional That Is a Whole Number From 1 to 20** — Read as `<amount>`, the number of sketches. Defaults to 5.
- **First Positional That Is an `ace-weaver` Project Folder** — Read as `<project-folder>`, the folder holding `public/project.json`, as a full path or the folder name, such as `30-2000-01-01-padel-north-court-group-session`.
- **Everything Else, Joined With Spaces** — Read as `<free-form message>`: color cues, and family wishes such as "no shaders" or "paper only".

Valid invocations:

- `/draft-background-visual 30-2000-01-01-padel-north-court-group-session` — 5 sketches, with a palette sampled from the project's clips
- `/draft-background-visual 3 "warm autumn forest"` — 3 sketches, with a palette built from the message, and no project
- `/draft-background-visual 5 30-2000-01-01-padel-north-court-group-session "more tennis-colored, less neon"` — The message overrides the sampled palette

## Output Artifacts

Files, in `<project>/public/backgrounds/recipe/<sketch-folder>/`:

- **`<sketch-folder>.pde`** — The Processing sketch. `/render-background-visual` renders it with `ace-weaver background`.
- **`data/<sketch-folder>.glsl`** — The fragment shader, for a shader-family sketch only.

Naming:

- **The Folder Takes Family, Motif, and Palette** — `<family>_<motif>_<palette-descriptor>_portrait/`, in snake_case with no date. Processing turns the folder name into a Java class name, which can't hold a hyphen or start with a digit, and the `.pde` file takes the same name.
- **`<family>`** — `paper`, `floodlight`, or `shader`.
- **`<motif>`** — A short geometry noun, such as `dots_ripple`, `isolines_drift`, `hex_pulse`, `chevron_drift`, or `bayer_wave`.
- **`<palette-descriptor>`** — 1 to 3 snake_case words from the dominant color or the message, such as `cool_midnight`, `tennis_dusk`, or `sodium_court`. A palette without a project or a color cue takes `random_<adjective>`, such as `random_indigo`.
- **The Render Takes the Sketch's Name** — `paper_dots_ripple_cool_midnight_portrait/` renders to `paper_dots_ripple_cool_midnight_portrait.mp4`. `ace-weaver background` names it so by default.
- **At Most 50 Characters** — Shorten `<motif>` first.

## Guard Rails

- **Write Scope** — Write only inside the project's `public/backgrounds/recipe/`. Sampled frames go to `/tmp/draft-background-frames/`, which is scratch.
- **Never Render** — This Skill writes source. `/render-background-visual` renders, when the operator has picked a winner.
- **Never Commit to Git** — The operator commits when satisfied.
- **No Overwrites** — An existing sketch is never overwritten. A taken folder name gets `_2`, then `_3`.
- **Nothing Installed on the Host** — FFmpeg comes from the project's packages, and the median cut runs in Python with Pillow or in the `dpokidov/imagemagick:latest` image. Stop with a clear error when neither is available.

## Starting Points

### Starters

- **Where** — Every sketch folder in `starter/visual/` of the `ace-weaver` checkout, one or more per finished project. `/wrap-video` copies each one there unchanged, so each one already loops and reads the headless variables.
- **Finding the Folder** — `"$(dirname "$(readlink -f "$(command -v ace-weaver)")")/starter/visual"`. The path resolves through the `ace-weaver` command, so it works from a session in a project folder too.
- **Picking One** — The starter closest in family and motif, judged by its folder name and header comment. When two fit equally, take the newest folder. Keep its structure: the headless block, the loop phase, and the posterize. Change the palette and the motif math.
- **Git Ignores `starter/`** — The starters stay on this machine, so a fresh install has none.

### No Starter Yet

A fresh install has nothing in `starter/visual/`. Start from the skeleton of the sketch's family below. Each one already loops seamlessly every `LOOP_SECONDS` and reads the headless variables `ace-weaver background` sets. Change the palette, `LOOP_SECONDS`, and the motif math. The paper and floodlight skeletons were checked with a real `ace-weaver background` render, and the step across their seam matched a step between two neighboring frames. Not verified: the shader skeleton, because the machine it was written on can't load Processing's OpenGL library.

#### Paper Skeleton

Flat one-color ground, a dot lattice with per-cell displacement, a 4×4 Bayer dither, and a 3-band posterize into 4 colors: `basePaper` plus `ink0` to `ink2`.

```java
// Paper <Motif> — Portrait
//
// <one-line description of the motif and the palette>
//
// Loops seamlessly every `LOOP_SECONDS`: every moving value is driven by the
// phase `p`, which runs from 0 to 1, and the noise is sampled on a circle.
//
// Headless render mode (used by `ace-weaver background`):
//   RENDER_FRAMES=<N>    render N frames to RENDER_OUTPUT then exit()
//   RENDER_OUTPUT=<dir>  absolute destination for frame_####.png
//   RENDER_FPS=<f>       fps for deterministic time, default 30
//
// Keys (interactive mode):
//   s / S   save current frame
//   space   pause / resume

float LOOP_SECONDS = 10.0;

float dotSpacing = 24;
int   levels     = 3;

float dotRadiusLow  = 0.7;
float dotRadiusMid  = 1.8;
float dotRadiusHigh = 3.2;

color basePaper = color(<R>, <G>, <B>);
color ink0      = color(<R>, <G>, <B>);  // small dots
color ink1      = color(<R>, <G>, <B>);  // mid dots
color ink2      = color(<R>, <G>, <B>);  // large dots

float flowScale  = 0.0035;
float flowRadius = 0.9;
float flowAmp    = 6.0;

// Whole cycles per loop, so the waves meet themselves at the seam
int waveACycles = 2;
int waveBCycles = 1;

int[] bayer = { 0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5 };

boolean paused = false;
float tFrozen = 0.0;
int renderFrames = 0;
String renderOutput = null;
float renderFps = 30.0;

void setup() {
  size(1080, 1920);
  ellipseMode(CENTER);
  noStroke();
  noiseDetail(4, 0.55);

  String envFrames = System.getenv("RENDER_FRAMES");
  String envOutput = System.getenv("RENDER_OUTPUT");
  String envFps    = System.getenv("RENDER_FPS");
  if (envFrames != null && envOutput != null) {
    renderFrames = Integer.parseInt(envFrames.trim());
    renderOutput = envOutput.trim();
    if (envFps != null && envFps.trim().length() > 0) {
      renderFps = Float.parseFloat(envFps.trim());
    }
    frameRate(renderFps);
  }
}

void draw() {
  float t;
  if (renderFrames > 0) {
    t = (float) (frameCount - 1) / renderFps;
  } else {
    t = paused ? tFrozen : millis() / 1000.0;
  }
  float p = (t % LOOP_SECONDS) / LOOP_SECONDS;
  float ringX = flowRadius * cos(TWO_PI * p);
  float ringY = flowRadius * sin(TWO_PI * p);

  background(basePaper);

  int cols = (int) ceil(width  / dotSpacing);
  int rows = (int) ceil(height / dotSpacing);

  for (int row = 1; row < rows; row++) {
    for (int col = 1; col < cols; col++) {
      float xi = col * dotSpacing;
      float yi = row * dotSpacing;

      // Directionless 2D flow, sampled on a circle so it loops
      float nX = noise(xi * flowScale + ringX, yi * flowScale + ringY);
      float nY = noise(xi * flowScale + 100.0 + ringX,
                       yi * flowScale + 100.0 + ringY);
      float x = xi + (nX - 0.5) * 2.0 * flowAmp;
      float y = yi + (nY - 0.5) * 2.0 * flowAmp;

      // Wave field, varied per motif. The weights sum to 1 before the rescale,
      // so the outer bands light up.
      float w = sin(x * 0.013 + TWO_PI * p * waveACycles) * 0.6
              + sin(y * 0.011 - TWO_PI * p * waveBCycles) * 0.4;
      w = w * 0.5 + 0.5;

      // Bayer threshold indexed per lattice cell, not per pixel
      int bi = (col & 3) + (row & 3) * 4;
      w += ((bayer[bi] + 0.5) / 16.0 - 0.5) / levels;
      w = constrain(w, 0, 0.9999);

      // Posterize as a whole-number band, never a float threshold
      int band = constrain((int) (w * levels), 0, levels - 1);
      color ink; float rad;
      if      (band == 0) { ink = ink0; rad = dotRadiusLow;  }
      else if (band == 1) { ink = ink1; rad = dotRadiusMid;  }
      else                { ink = ink2; rad = dotRadiusHigh; }

      fill(ink);
      ellipse(x, y, rad * 2, rad * 2);
    }
  }

  if (renderFrames > 0) {
    saveFrame(renderOutput + "/frame_####.png");
    if (frameCount >= renderFrames) {
      exit();
    }
  }
}

void keyPressed() {
  if (key == 's' || key == 'S') {
    saveFrame("<sketch_name>_####.png");
  } else if (key == ' ') {
    if (paused) tFrozen += millis() / 1000.0 - tFrozen;
    paused = !paused;
  }
}
```

#### Floodlight Skeleton

A cell tessellation whose brightness rides a wave-plus-noise field, with a 4-tier ladder whose lowest tier draws nothing, in 5 colors: `cBg` plus `cShadow`, `cMid1`, `cMid2`, and `cChalk`.

```java
// Floodlight <Motif> — Portrait
//
// <one-line description of the motif and the palette>
//
// Loops seamlessly every `LOOP_SECONDS`: every moving value is driven by the
// phase `p`, which runs from 0 to 1, and the noise is sampled on a circle.
//
// Headless render mode (used by `ace-weaver background`):
//   RENDER_FRAMES=<N>    render N frames to RENDER_OUTPUT then exit()
//   RENDER_OUTPUT=<dir>  absolute destination for frame_####.png
//   RENDER_FPS=<f>       fps for deterministic time, default 30
//
// Keys (interactive mode):
//   s / S   save current frame
//   space   pause / resume

float LOOP_SECONDS = 10.0;

float cellSize   = 32;
float cellShrink = 0.92;

color cBg     = color(<R>, <G>, <B>);  // near-black ground
color cShadow = color(<R>, <G>, <B>);  // dim ground tint
color cMid1   = color(<R>, <G>, <B>);  // dusty mid
color cMid2   = color(<R>, <G>, <B>);  // active mid
color cChalk  = color(<R>, <G>, <B>);  // hot peak

float waveAFreq   = 6;
float waveBFreq   = 9;
float noiseRadius = 0.8;

// Whole cycles per loop, so the waves meet themselves at the seam
int waveACycles = 2;
int waveBCycles = 3;

float edgeLow  = 0.92;
float edgeHigh = 1.00;

boolean paused = false;
float tFrozen = 0.0;
int renderFrames = 0;
String renderOutput = null;
float renderFps = 30.0;

void setup() {
  size(1080, 1920);
  noStroke();

  String envFrames = System.getenv("RENDER_FRAMES");
  String envOutput = System.getenv("RENDER_OUTPUT");
  String envFps    = System.getenv("RENDER_FPS");
  if (envFrames != null && envOutput != null) {
    renderFrames = Integer.parseInt(envFrames.trim());
    renderOutput = envOutput.trim();
    if (envFps != null && envFps.trim().length() > 0) {
      renderFps = Float.parseFloat(envFps.trim());
    }
    frameRate(renderFps);
  }
}

void draw() {
  float t;
  if (renderFrames > 0) {
    t = (float) (frameCount - 1) / renderFps;
  } else {
    t = paused ? tFrozen : millis() / 1000.0;
  }
  float p = (t % LOOP_SECONDS) / LOOP_SECONDS;
  float ringX = noiseRadius * cos(TWO_PI * p);
  float ringY = noiseRadius * sin(TWO_PI * p);

  background(cBg);

  int cols = (int) ceil(width  / cellSize) + 2;
  int rows = (int) ceil(height / cellSize) + 2;

  for (int row = -1; row < rows; row++) {
    float cy = row * cellSize;
    for (int col = -1; col < cols; col++) {
      float cx = col * cellSize;
      float u = cx / width;
      float v = cy / height;

      float waveA = sin(v * waveAFreq * TWO_PI + TWO_PI * p * waveACycles);
      float waveB = sin(u * waveBFreq * TWO_PI - TWO_PI * p * waveBCycles);
      float n = noise(u * 4 + ringX, v * 7 + ringY);
      float w = waveA * 0.45 + waveB * 0.25 + (n - 0.5) * 1.6;
      w = constrain(w * 0.5 + 0.5, 0, 1);

      float hot = smoothstep(edgeLow, edgeHigh, w);

      color ink; float scale;
      if      (w < 0.35)   { continue; }
      else if (w < 0.62)   { ink = cShadow; scale = 0.55; }
      else if (w < 0.84)   { ink = cMid1;   scale = 0.78; }
      else if (hot < 0.55) { ink = cMid2;   scale = 0.90; }
      else                 { ink = cChalk;  scale = 1.00; }

      fill(ink);
      // The motif's cell shape: rect() for a grid, beginShape() and vertex()
      // for a hex, arc() for arcs, triangle() for a fracture.
      ellipse(cx, cy, cellSize * cellShrink * scale, cellSize * cellShrink * scale);
    }
  }

  if (renderFrames > 0) {
    saveFrame(renderOutput + "/frame_####.png");
    if (frameCount >= renderFrames) {
      exit();
    }
  }
}

float smoothstep(float edge0, float edge1, float x) {
  float k = constrain((x - edge0) / (edge1 - edge0), 0, 1);
  return k * k * (3 - 2 * k);
}

void keyPressed() {
  if (key == 's' || key == 'S') {
    saveFrame("<sketch_name>_####.png");
  } else if (key == ' ') {
    if (paused) tFrozen += millis() / 1000.0 - tFrozen;
    paused = !paused;
  }
}
```

#### Shader Skeleton

`P2D` mode and one GLSL fragment shader in `data/<sketch-folder>.glsl`, with the palette as 3 `vec3` constants. The `.pde` loads the shader and passes the loop phase and the resolution.

```java
// Shader <Motif> — Portrait
//
// <one-line description of the motif and the palette>. The pattern lives in
// data/<sketch-folder>.glsl.
//
// Loops seamlessly every `LOOP_SECONDS`: the shader is driven only by the
// phase `p`, which runs from 0 to 1.
//
// Headless render mode (used by `ace-weaver background`):
//   RENDER_FRAMES=<N>    render N frames to RENDER_OUTPUT then exit()
//   RENDER_OUTPUT=<dir>  absolute destination for frame_####.png
//   RENDER_FPS=<f>       fps for deterministic time, default 30
//
// Keys (interactive mode):
//   s / S   save current frame
//   space   pause / resume

float LOOP_SECONDS = 10.0;

PShader sh;
boolean paused = false;
float tFrozen = 0.0;
int renderFrames = 0;
String renderOutput = null;
float renderFps = 30.0;

void setup() {
  size(1080, 1920, P2D);
  noStroke();
  sh = loadShader("<sketch-folder>.glsl");

  String envFrames = System.getenv("RENDER_FRAMES");
  String envOutput = System.getenv("RENDER_OUTPUT");
  String envFps    = System.getenv("RENDER_FPS");
  if (envFrames != null && envOutput != null) {
    renderFrames = Integer.parseInt(envFrames.trim());
    renderOutput = envOutput.trim();
    if (envFps != null && envFps.trim().length() > 0) {
      renderFps = Float.parseFloat(envFps.trim());
    }
    frameRate(renderFps);
  }
}

void draw() {
  float t;
  if (renderFrames > 0) {
    t = (float) (frameCount - 1) / renderFps;
  } else {
    t = paused ? tFrozen : millis() / 1000.0;
  }
  float p = (t % LOOP_SECONDS) / LOOP_SECONDS;

  sh.set("phase", p);
  sh.set("resolution", float(width), float(height));
  shader(sh);
  rect(0, 0, width, height);

  if (renderFrames > 0) {
    saveFrame(renderOutput + "/frame_####.png");
    if (frameCount >= renderFrames) {
      exit();
    }
  }
}

void keyPressed() {
  if (key == 's' || key == 'S') {
    saveFrame("<sketch_name>_####.png");
  } else if (key == ' ') {
    if (paused) tFrozen += millis() / 1000.0 - tFrozen;
    paused = !paused;
  }
}
```

```glsl
#ifdef GL_ES
precision highp float;
#endif

uniform float phase;
uniform vec2  resolution;

const float TAU = 6.28318530718;

// Three-color palette, varied per sketch. Keep the luminance gaps even; a
// dark palette makes up for tight luminance with wide hue separation.
const vec3 c1 = vec3(<R>, <G>, <B>);   // shadow, the lowest band
const vec3 c2 = vec3(<R>, <G>, <B>);   // mid
const vec3 c3 = vec3(<R>, <G>, <B>);   // highlight

const float pixelSize = 4.0;
const float levels    = 3.0;

// 4x4 Bayer matrix
const float bayer[16] = float[16](
   0.0, 8.0, 2.0,10.0,
  12.0, 4.0,14.0, 6.0,
   3.0,11.0, 1.0, 9.0,
  15.0, 7.0,13.0, 5.0
);

void main() {
  vec2 px = floor(gl_FragCoord.xy / pixelSize) * pixelSize;
  vec2 uv = px / resolution.xy;

  // Aspect-correct so the field is even on portrait
  vec2 p = uv;
  p.x *= resolution.x / resolution.y;

  // Domain warp. Every phase term is a whole number of turns, so the last
  // frame meets the first.
  float tw = TAU * phase;
  vec2 warp = vec2(
    sin(p.y * 2.86 + tw) + cos(p.x * 1.98 - tw),
    cos(p.x * 2.42 - tw) + sin(p.y * 1.54 + 2.0 * tw)
  ) * 0.18;
  vec2 q = p + warp;

  // Plane-wave interference. The weights sum to 1, so the wave reaches the
  // full [-1, 1] range before the rescale.
  float w = sin(q.x * 12.0 + q.y * 9.0 + 2.0 * tw) * 0.6
          + sin(q.x * 6.0 - q.y * 15.0 + tw) * 0.4;
  w = w * 0.5 + 0.5;

  // Bayer indexed on the low-resolution grid, not on raw gl_FragCoord
  vec2 bp = mod(px / pixelSize, 4.0);
  int bi = int(bp.x) + int(bp.y) * 4;
  w += ((bayer[bi] + 0.5) / 16.0 - 0.5) / levels;
  w = clamp(w, 0.0, 0.9999);

  // Posterize as a whole-number band, never a float threshold
  int band = clamp(int(floor(w * levels + 0.5)), 0, int(levels) - 1);

  vec3 color = (band == 0) ? c1 : (band == 1) ? c2 : c3;
  gl_FragColor = vec4(color, 1.0);
}
```

### Another Source

A sketch the operator names, such as one in an earlier project's `public/backgrounds/recipe/`.

## Processing Rules

### Families

| Family     | Colors | Rules                                                                                                                                                                                                                                                     |
| ---------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Paper      | 4      | One flat ground color with no grain. Flow from two `noise()` samples offset by `+100, +100`, never a marching sine. `dotSpacing = 24`, radii `0.7 / 1.8 / 3.2`, and `levels = 3`.                                                                         |
| Floodlight | 5      | A tight `smoothstep` edge, `0.92` to `1.0`. The lowest tier, `w < 0.35`, draws nothing, so `cBg` shows as night between lit cells. Cells of about 24 to 32 px for a hex or 32 to 48 px for a grid, at a pitch that doesn't line up with the tile borders. |
| Shader     | 3      | `highp` precision, the aspect correction before any field math, and the Bayer dither on the low-resolution grid.                                                                                                                                          |

This is a living-document table — add rows as new contexts are identified.

- **The Rotation** — The sketches go through `[paper, floodlight, shader]` in order, so 5 sketches are 2 paper, 2 floodlight, and 1 shader. "paper only" makes every sketch paper, "no shaders" rotates `[paper, floodlight]`, and "give me a shader" includes at least one.
- **Motifs** — Paper: `dots_ripple`, `isolines_drift`, `truchet_quarter_arcs`, `ink_breath`, `strokes_flow_field`. Floodlight: `grid_pulse`, `hex_pulse`, `concentric_arcs`, `chevron_drift`, `delaunay_fracture`, `hatch_lines`. Shader: `bayer_wave`, `domain_warp`, `voronoi_breathing`, `ember_drift`. Invent one when none fits, and never repeat a motif in one run.
- **Crisp and Sharp** — Tight edges, dense cells, and bright enough colors to read behind the tiles. A soft or hazy result is wrong.

### Palette

- **Which Source** — The message overrides the clips. A message with color cues, such as "warmer" or "cool steel", builds the palette from those words and skips the sampling. Otherwise a project's clips are sampled. With neither, each sketch gets its own random palette.
- **Which Clips** — Every video and image directly in `public/clips/`, never a `-last.png` and never `public/clips/unused/`. Skip a clip whose first shot type is `b-roll`, and skip an empty or unreadable file. Fewer than 3 clips left means a random palette, with a one-line warning.
- **Sampling** — 3 frames per video or animated image, at 5%, 50%, and 95% of its length, and 1 per still. Skip an animated WebP, which the project's FFmpeg can't read. At most 60 frames: past 20 clips, sample 20 evenly. Each frame is scaled to 320 px wide.

  ```bash
  FFMPEG="<project>/remotion/node_modules/ffmpeg-static/ffmpeg"
  mkdir -p /tmp/draft-background-frames
  # For each clip, read its length:
  "$FFMPEG" -nostdin -i "<clip>" 2>&1 | awk '/Duration:/ {gsub(/,/,"",$2); print $2}' | head -1
  # Convert HH:MM:SS.ss to seconds, then for each of the 3 timestamps:
  "$FFMPEG" -nostdin -y -ss "<ts>" -i "<clip>" -frames:v 1 -q:v 4 -vf "scale=320:-1" \
    /tmp/draft-background-frames/<clip-stem>_<ts-pct>.jpg
  ```

- **Median Cut** — Quantize the frames to the family's color count with Python and Pillow, or with ImageMagick in its image:

  ```bash
  docker run --rm -v /tmp/draft-background-frames:/in \
    dpokidov/imagemagick:latest \
    convert /in/*.jpg +append -resize 1024x256\! \
            -colors <N> -unique-colors txt:- > /tmp/draft-background-palette.txt
  ```

- **Slot Order, by Luminance** — Paper: the lightest is `basePaper` and the rest, darkest first, are `ink0` to `ink2`; reverse it for a light-on-dark "midnight" look. Floodlight: the darkest is `cBg` and the rest go up the ladder. Shader: `c1` to `c3`, darkest first.
- **The Gap Check** — Luminance is `0.299*R + 0.587*G + 0.114*B`. Re-roll when two neighboring slots are less than 0.04 apart and within 30° of hue, because such a palette collapses into fewer bands. A dark palette, at most 0.3 luminance, needs its two lighter slots in different hue families. Stop with a clear error after 3 failed re-rolls.
- **A Random Palette** — Hues at least 30° apart, with luminance spread evenly from 0.05 to 0.95, and the same gap check.

## Seamless Loop

**Every sketch is one loop of exactly `LOOP_SECONDS`**, the deliverable's length rounded up to the next whole 10 s: a 74.1 s deliverable gets 80 s. The Kit repeats the background under the whole composition, so a seam would show as a jump.

- **One Phase** — Every moving value is driven by `p = (t % LOOP_SECONDS) / LOOP_SECONDS`, which runs from 0 to 1. The skeletons do this already.
- **Whole Cycles per Loop** — Motion is `sin(TWO_PI * p * k)` or `cos(TWO_PI * p * k)` with a whole-number `k`. A speed that isn't a whole number of cycles per loop breaks the seam.
- **Noise on a Circle** — Noise is sampled at `(x + r * cos(TWO_PI * p), y + r * sin(TWO_PI * p))`, never at a time that grows, so `p = 1` lands on the same noise as `p = 0`. A shader takes `p` as its `phase` uniform.
- **The Check** — Frame 0 and the frame at `LOOP_SECONDS` look the same.

## Known Pitfalls

Found while authoring earlier sketches. The skeletons already avoid them, so don't undo the fixes when changing the motif math.

- **Float-Threshold Bands** — `if (w < 0.6667)` sends the top band into the middle in single-precision GLSL. Posterize with `int band = int(floor(w * levels + 0.5))`.
- **Starved Outer Bands** — `1.0 * sin(A) + 0.5 * sin(B)` then `w * 0.25 + 0.5` keeps `w` inside 0.125 to 0.875, so the outer bands never light up. The weights sum to 1 before the `* 0.5 + 0.5` rescale.
- **Bayer Shimmer** — Indexing the dither by pixel, not by lattice cell (`col & 3`, `row & 3`), makes the pattern shimmer instead of moving with the lattice.
- **Stretched Field on Portrait** — A raw `uv` in the warp stretches the field sideways at 1080×1920. Apply `p.x *= resolution.x / resolution.y` first.
- **Two Noise Fields That Match** — `noiseSeed()` is global. Offset the second sample by `+100, +100` instead of seeding a second field.
- **Grain on the Paper Ground** — Per-pixel `random()` or a wide `noise()` overlay fights the lattice and slows a frame from under 16 ms to about 200 ms. The ground is one `background(color)` call.
- **Time-Driven Motion** — `t * speed` in a wave or in `noise()` never repeats, so the loop jumps at the seam. Drive motion by `p`.

## Execution

### Step 1 — Resolve Inputs

Resolve the amount, the project, and the message, per "Arguments". Ask the operator whenever an input is unclear.

### Step 2 — Pick a Starting Point

Decide the family of each sketch by the rotation in "Processing Rules". For each one, take the closest starter, per "Starters". With none, take the family's skeleton in "No Starter Yet". Take another source only when the operator names one.

### Step 3 — Write the Files

For each sketch, in rotation order:

1. Build the palette per "Palette", with the family's color count, and run the gap check.
2. Pick a motif, and name the folder per "Output Artifacts".
3. Write `<sketch-folder>.pde`, plus `data/<sketch-folder>.glsl` for a shader, from the starting point with the palette and the motif math filled in.

### Step 4 — Check the Loop

Walk each sketch against "Seamless Loop" and "Known Pitfalls": `LOOP_SECONDS` set to the rounded deliverable length, every moving value driven by `p`, whole cycles, and noise on a circle.

### Step 5 — Report

Report per "Report Findings".

## Report Findings

Print one row per sketch, with its folder, family, motif, palette, and starting point, so the operator can pick a winner and run `/render-background-visual` at once:

```markdown
| # | Folder | Family | Motif | Palette | Starting Point |
| - | ------ | ------ | ----- | ------- | -------------- |
```

## Worked Example

Operator: `/draft-background-visual 3 30-2000-01-01-padel-north-court-group-session`

1. The project resolves, with a 74.1 s deliverable, so `LOOP_SECONDS` is 80. The message is empty, so the clips are sampled.
2. The rotation gives paper, floodlight, and shader. `starter/visual/` holds one paper starter, so the paper sketch starts from it, and the other two from their skeletons.
3. 54 frames from 18 action clips give a blue court palette, named `court_indigo`.
4. `paper_isolines_drift_court_indigo_portrait/`, `floodlight_hex_pulse_court_indigo_portrait/`, and `shader_domain_warp_court_indigo_portrait/` with its `data/` shader are written.
5. The report lists the three, ready for the operator's pick.

## Out of Scope

- **Rendering a Sketch** — `/render-background-visual` owns the render half.
- **Authoring the Bed or Planning Scenes** — The sibling Skills in the Family table above.
- **Changing an Existing Sketch in Place** — The Skill writes a new sketch at a free name.
- **A Sketch That Isn't Portrait** — Every skeleton is `size(1080, 1920)`.
- **Picking the Winner** — The operator's judgement; the Skill offers options.
