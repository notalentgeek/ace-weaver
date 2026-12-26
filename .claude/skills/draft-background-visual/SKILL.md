---
name: draft-background-visual
description: 'Author N portrait Processing background sketches (1080x1920 `.pde`) for an ace-weaver project, each in `public/backgrounds/recipe/<family>_<motif>_<palette>_portrait/`. Three families: paper, floodlight, and shader. The palette is sampled from the project''s own clips. Writes `.pde` files only (plus `data/<name>.glsl` for a shader) and renders nothing. Triggered by phrases like "draft 5 backgrounds for padel-30" or "make 3 generative backgrounds for this project". Don''t use it to render a sketch (that is `/render-background-visual`) or for a sketch that isn''t portrait.'
user_invocable: true
---

# /draft-background-visual

Authoring step for the generative-art background of a short-form video project.

- **Produces** — N fresh standalone Processing sketches in the project's `public/backgrounds/recipe/`, with a palette sampled from the project's own clips, so the background suits the tiles laid over it.
- **Per Output** — One self-contained `.pde`, plus a `data/<name>.glsl` sibling for shader-family outputs.
- **After the Run** — The operator picks a winner from the N candidates, and `/render-background-visual` renders it with `ace-weaver background`.
- **Self-Contained** — Every fact required to author a sketch is inlined below: the three family skeletons, the palette-extraction algorithm, the Docker frame-sampling invocation, the known-pitfall list, and the crisp-and-sharp aesthetic constraints.

## Arguments

Argument shape: `/draft-background-visual [<amount>] [<project-folder>] [<free-form message>]`. All three positionals are optional and are disambiguated by content.

- **First Positional That Is a Pure Integer in `[1, 20]`** — Read as `<amount>`. Defaults to `5` when absent.
- **First Positional That Is an `ace-weaver` Project Folder** — Read as `<project-folder>`, the folder holding `public/project.json`, as a full path or the folder name, such as `30-2000-01-01-padel-north-court-group-session`.
- **Everything Else, Joined With Spaces** — Read as `<free-form message>`.

Valid invocations:

- `/draft-background-visual` — 5 outputs, no project, no message; pure-random palette per output (see "Palette When No Project Folder")
- `/draft-background-visual 3` — 3 outputs, no project, no message; pure-random palette per output
- `/draft-background-visual 30-2000-01-01-padel-north-court-group-session` — 5 outputs, palette sampled from the project's action clips, no message
- `/draft-background-visual "warm beige nature"` — 5 outputs, palette derived from message keywords, no project
- `/draft-background-visual 5 30-2000-01-01-padel-north-court-group-session "more tennis-colored, less neon"` — Full triple

## Paths

- **Sketch Home** — `<project>/public/backgrounds/recipe/<sketch-folder>/`.
  - Each sketch is its own folder holding `<sketch-folder>.pde`, because Processing requires the file to match its folder.
  - Shader outputs add a `data/<sketch-folder>.glsl` sibling file.
- **Starter Sketches** — Every sketch folder in `starter/visual/` of the `ace-weaver` folder, one or more per finished project. `/wrap-video` copies each one there, unchanged, so each one already loops seamlessly and reads the headless variables. Copy the one closest in family and motif when a skeleton below isn't enough. Git ignores `starter/`, so a fresh install has none, and the skeletons below are then the only source.
  - **Finding the Folder** — `"$(dirname "$(readlink -f "$(command -v ace-weaver)")")/starter/visual"`. The path resolves through the `ace-weaver` command, so it works from a session in a project folder too.
- **The Project's FFmpeg** — `<project>/remotion/node_modules/ffmpeg-static/ffmpeg`, installed with the project's packages.

## Output Naming Convention

- **Folder** — `<family>_<motif>_<palette-descriptor>_portrait/`, snake_case, with no date prefix. Processing turns the folder name into a Java class name, which can't hold a hyphen or start with a digit.
- **Main File** — `<family>_<motif>_<palette-descriptor>_portrait.pde`; the filename matches the folder name verbatim, per the Java identifier rule.
- **Shader Extra File** — `data/<family>_<motif>_<palette-descriptor>_portrait.glsl`, for shader-family outputs only.
- **`<family>`** — One of `paper`, `floodlight`, `shader`.
- **`<motif>`** — A short geometry noun, kebab converted to snake_case — `dots_ripple`, `isolines_drift`, `truchet_quarter_arcs`, `hex_pulse`, `grid_pulse`, `chevron_drift`, `voronoi_breathing`, `ember_drift`, `bayer_wave`. Pick from the catalog below or invent a new one.
- **`<palette-descriptor>`** — A 1-3-token snake_case string derived from the dominant sampled hue or from the message — `cool_midnight`, `cool_mist`, `tennis_dusk`, `squash_warm`, `court_neon`, `sodium_court`, `forest_chalk`. Never a venue, a project number, or a date, because a finished sketch may be copied into these Skills as the next starter, and `ace-weaver` is public.
  - For a pure-random palette (no project, no message), pick a generic descriptor such as `random_<adjective>` (`random_dusk`, `random_indigo`).
- **Length Cap** — The folder name stays under 50 characters, so the full path stays short on every system. Truncate `<motif>` first when needed.

## Family Catalog

Three families are in production use, inlined here from sketches that shipped.

- **Default Rotation** — Each invocation rotates through `[paper, floodlight, shader]` in order, so a 5-output run yields 2 paper + 2 floodlight + 1 shader.
- **Message Excludes a Family** ("no shaders", "paper-only") — Restrict the rotation to the remaining families.
- **Message Names a Single Family** — Emit every output in that family.

### Paper Family

Pattern: flat one-color ground + dot lattice (or other regular cell layout) + per-cell displacement + 4×4 Bayer ordered dither + 3-band posterize → 4-color palette (`basePaper` + `ink0`/`ink1`/`ink2`).

Hard Rules:

- Flat ground, one color, no per-pixel noise on the background
- "Alive but not directional" — use a Perlin flow field (two `noise()` samples with `+100, +100` spatial offset for decorrelated dx/dy), never a marching sine wave
- `dotSpacing = 24` for portrait 1080×1920 — denser than the original 32 px landscape default, per the sharpness rule
- Radius ladder `0.7 / 1.8 / 3.2` for portrait, against `0.7 / 1.6 / 2.6` for landscape, so peaks bloom slightly against tiled foregrounds
- `levels = 3` always

Inlined skeleton. Paste it verbatim and vary only the four `color(...)` constants and the displacement/wave-sampling math:

```java
// Paper <Motif> — Portrait
//
// <one-line description of the motif>
//
// Headless render mode (used by `ace-weaver background`):
//   RENDER_FRAMES=<N>    render N frames to RENDER_OUTPUT then exit()
//   RENDER_OUTPUT=<dir>  absolute destination for frame_####.png
//   RENDER_FPS=<f>       fps for deterministic time, default 30
//
// Keys (interactive mode):
//   s / S   save current frame
//   space   pause / resume

float dotSpacing = 24;
int   levels     = 3;

float dotRadiusLow  = 0.7;
float dotRadiusMid  = 1.8;
float dotRadiusHigh = 3.2;

color basePaper = color(<R>, <G>, <B>);
color ink0      = color(<R>, <G>, <B>);  // small dots
color ink1      = color(<R>, <G>, <B>);  // mid dots
color ink2      = color(<R>, <G>, <B>);  // large dots

float flowScale = 0.0035;
float flowSpeed = 0.18;
float flowAmp   = 6.0;

float waveFreq  = <2..7>;
float waveSpeed = <0.6..1.6>;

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
    t = (float) frameCount / renderFps;
  } else {
    t = paused ? tFrozen : millis() / 1000.0;
  }

  background(basePaper);

  int cols = (int) ceil(width  / dotSpacing);
  int rows = (int) ceil(height / dotSpacing);

  for (int row = 1; row < rows; row++) {
    for (int col = 1; col < cols; col++) {
      float xi = col * dotSpacing;
      float yi = row * dotSpacing;

      // Directionless 2D flow displacement
      float nX = noise(xi * flowScale,         yi * flowScale,         t * flowSpeed);
      float nY = noise(xi * flowScale + 100.0, yi * flowScale + 100.0, t * flowSpeed);
      float dx = (nX - 0.5) * 2.0 * flowAmp;
      float dy = (nY - 0.5) * 2.0 * flowAmp;
      float x = xi + dx;
      float y = yi + dy;

      // Wave field, varied per motif. Must use the full [-1, 1] range
      // BEFORE the *0.5 + 0.5 rescale, or the outer bands starve.
      float w = sin(x * 0.013 + t * waveSpeed) * 0.6
              + sin(y * 0.011 - t * waveSpeed * 0.8) * 0.4;
      w = w * 0.5 + 0.5;

      // Bayer threshold indexed PER LATTICE CELL (col, row) — NOT per pixel
      int bi = (col & 3) + (row & 3) * 4;
      float threshold = (bayer[bi] + 0.5) / 16.0 - 0.5;
      w += threshold / levels;
      w = constrain(w, 0, 0.9999);

      // Posterize as INTEGER index (avoid float-threshold band bug)
      int band = (int) (w * levels);
      band = constrain(band, 0, levels - 1);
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

Vary the wave-sampling math per motif. Geometry varies; the surrounding skeleton stays.

- `dots_ripple` — Two perpendicular sines
- `isolines_drift` — A quantized height field with band-boundary detection
- `truchet_quarter_arcs` — `arc()` calls per Bayer band in place of `ellipse()`

### Floodlight Family

Pattern: cell tessellation (square grid, hex lattice, concentric arcs, Voronoi cells, Delaunay triangles, etc.) + per-cell brightness driven by a wave-plus-noise field + 4-tier brightness ladder where the lowest tier draws nothing → 5-color palette (`cBg` + 4 active tiers `cShadow`, `cMid1`, `cMid2`, `cChalk`).

Hard Rules:

- Tight `smoothstep` edge — `edgeLow=0.92, edgeHigh=1.0` (8% of dynamic range) per the crisp-and-sharp rule
- Lowest tier (`w < 0.35`) draws nothing, leaving `cBg` as negative space. This is what makes the family read as "stadium-floodlit cells over dark night"
- Cell size on portrait 1080×1920 — roughly 24-32 px circumradius for hex, or 32-48 px for grid, so individual cells read as distinct structural units rather than a soft gradient
- Cell tessellation must not align with the four-tile composition borders, so pick a pitch that breaks the rhythm

Inlined skeleton:

```java
// Floodlight <Motif> — Portrait
//
// <one-line description>
//
// Headless render mode (used by `ace-weaver background`):
//   RENDER_FRAMES=<N>    render N frames to RENDER_OUTPUT then exit()
//   RENDER_OUTPUT=<dir>  absolute destination for frame_####.png
//   RENDER_FPS=<f>       fps for deterministic time, default 30

float cellSize  = <24..40>;
float cellShrink = 0.92;

color cBg     = color(<R>, <G>, <B>);  // near-black ground
color cShadow = color(<R>, <G>, <B>);  // dim ground tint
color cMid1   = color(<R>, <G>, <B>);  // dusty mid
color cMid2   = color(<R>, <G>, <B>);  // active mid
color cChalk  = color(<R>, <G>, <B>);  // hot peak

float waveAFreq  = <4..8>;
float waveASpeed = <0.6..1.4>;
float waveBFreq  = <6..11>;
float waveBSpeed = <0.8..1.6>;
float noiseScale = 0.18;
float noiseSpeed = 0.22;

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
    t = (float) frameCount / renderFps;
  } else {
    t = paused ? tFrozen : millis() / 1000.0;
  }

  background(cBg);

  int cols = (int) ceil(width  / cellSize) + 2;
  int rows = (int) ceil(height / cellSize) + 2;

  for (int row = -1; row < rows; row++) {
    float cy = row * cellSize;
    for (int col = -1; col < cols; col++) {
      float cx = col * cellSize;
      float u = cx / width;
      float v = cy / height;

      float waveA = sin(v * waveAFreq * TWO_PI + t * waveASpeed);
      float waveB = sin(u * waveBFreq * TWO_PI - t * waveBSpeed);
      float n = noise(u * 4 + t * noiseSpeed, v * 7 - t * noiseSpeed * 0.6);
      float w = waveA * 0.45 + waveB * 0.25 + (n - 0.5) * 1.6;
      w = w * 0.5 + 0.5;
      w = constrain(w, 0, 1);

      float hot = smoothstep(edgeLow, edgeHigh, w);

      color ink; float scale;
      if      (w < 0.35)   { continue; }
      else if (w < 0.62)   { ink = cShadow; scale = 0.55; }
      else if (w < 0.84)   { ink = cMid1;   scale = 0.78; }
      else if (hot < 0.55) { ink = cMid2;   scale = 0.90; }
      else                 { ink = cChalk;  scale = 1.00; }

      fill(ink);
      // Replace this with the motif's specific cell shape:
      //   - rect(cx, cy, cellSize * cellShrink * scale, cellSize * cellShrink * scale)  for grid_pulse
      //   - hex via beginShape() / vertex() / endShape()                                 for hex_pulse
      //   - arc(cx, cy, ...) for concentric_arcs
      //   - triangle(...) for delaunay_fracture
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
  float t = constrain((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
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

### Shader Family

Pattern: `P2D` mode + a single GLSL fragment shader at `data/<sketch-name>.glsl`. Palette lives inside the GLSL as 3-4 `vec3` constants. The `.pde` is a minimal env-var skeleton that loads the shader and pipes time + resolution uniforms.

Hard Rules:

- `highp` precision for distance math, per the crisp-and-sharp rule
- Wave must reach the full `[-1, 1]` range before the `*0.5 + 0.5` rescale, or the shadow and highlight bands starve
- Posterize as an integer index, not a float threshold, or the top band routes into the middle
- Bayer dither computed on the low-res `px / pixelSize` grid, not on raw `gl_FragCoord`. Otherwise every chunky pixel contains a full 4×4 Bayer tile internally and the dither hides
- Aspect-correct the warp/sample coordinate by `p.x *= resolution.x / resolution.y` before any field math, or the field is horizontally stretched on portrait

Inlined `.pde` skeleton:

```java
// Shader <Motif> — Portrait
//
// <one-line description>. Pattern lives in data/<sketch-name>.glsl.
//
// Headless render mode (used by `ace-weaver background`):
//   RENDER_FRAMES=<N>    render N frames to RENDER_OUTPUT then exit()
//   RENDER_OUTPUT=<dir>  absolute destination for frame_####.png
//   RENDER_FPS=<f>       fps for deterministic time, default 30

PShader sh;
boolean paused = false;
float tFrozen = 0.0;
int renderFrames = 0;
String renderOutput = null;
float renderFps = 30.0;

void setup() {
  size(1080, 1920, P2D);
  noStroke();
  sh = loadShader("<sketch-name>.glsl");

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
    t = (float) frameCount / renderFps;
  } else {
    t = paused ? tFrozen : millis() / 1000.0;
  }

  sh.set("time", t);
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

Inlined GLSL skeleton (`data/<sketch-name>.glsl`) — Bayer dither + plane-wave + 3-band posterize:

```glsl
#ifdef GL_ES
precision highp float;
#endif

uniform float time;
uniform vec2  resolution;

// Three-color palette, varied per output. Keep luminance gaps comparable;
// for dark palettes, compensate tight luminance with wide hue separation.
const vec3 c1 = vec3(<R>, <G>, <B>);   // shadow / lowest band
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

  // Aspect-correct so the field is isotropic on portrait
  vec2 p = uv;
  p.x *= resolution.x / resolution.y;

  // Domain warp: directionless drift instead of a marching wave
  float tw = time * 0.35;
  vec2 warp = vec2(
    sin(p.y * 2.2 * 1.3 + tw * 1.1) + cos(p.x * 2.2 * 0.9 - tw * 0.7),
    cos(p.x * 2.2 * 1.1 - tw * 0.9) + sin(p.y * 2.2 * 0.7 + tw * 0.6)
  ) * 0.18;
  vec2 q = p + warp;

  // Plane-wave interference. Weights MUST sum to 1.0 so the wave reaches
  // the full [-1, 1] range before rescale.
  float w = sin(q.x * 12.0 + q.y * 9.0 + time * 1.5) * 0.6
          + sin(q.x * 6.0 - q.y * 15.0 + time * 0.8) * 0.4;
  w = w * 0.5 + 0.5;

  // Bayer indexed on the low-res grid (NOT raw gl_FragCoord)
  vec2 bp = mod(px / pixelSize, 4.0);
  int bi = int(bp.x) + int(bp.y) * 4;
  float threshold = (bayer[bi] + 0.5) / 16.0 - 0.5;
  w += threshold / levels;
  w = clamp(w, 0.0, 0.9999);

  // Integer-band posterize (NOT float-threshold)
  int band = int(floor(w * levels + 0.5));
  band = clamp(band, 0, int(levels) - 1);

  vec3 color = (band == 0) ? c1 : (band == 1) ? c2 : c3;
  gl_FragColor = vec4(color, 1.0);
}
```

## Palette Extraction

When `<project-folder>` is supplied, derive the palette from the project's action-clip footage.

### Step A: Enumerate Action Clips

- List every video and image directly in `public/clips/`, but never a `-last.png`, which is a held frame of a video. `public/clips/unused/` holds parked clips, so it is skipped.
- Skip a clip whose primary shot type, the first after the fit in its name, is `b-roll`, because b-roll isn't the court the background sits behind.
- Skip zero-byte or unreadable files.
- Fall back to the no-folder mode (pure-random palette) when fewer than 3 action clips remain.

### Step B: Frame Sample

- Sample 3 frames per video or animated image, at 5%, 50%, and 95% of its length, and 1 frame per still image, the image itself.
- Use the project's FFmpeg, so nothing is installed on the host.
- The project's FFmpeg can't read an animated WebP, so skip an animated WebP when sampling.
- Cap the total at 60 frames: when the action set holds more than 20 clips, sample 20 of them evenly.

```bash
FFMPEG="<project>/remotion/node_modules/ffmpeg-static/ffmpeg"
mkdir -p /tmp/draft-background-frames
# For each clip, read its length:
"$FFMPEG" -nostdin -i "<clip>" 2>&1 | awk '/Duration:/ {gsub(/,/,"",$2); print $2}' | head -1
# Convert HH:MM:SS.ss to seconds, then for each of the 3 timestamps:
"$FFMPEG" -nostdin -y -ss "<ts>" -i "<clip>" -frames:v 1 -q:v 4 -vf "scale=320:-1" \
  /tmp/draft-background-frames/<clip-stem>_<ts-pct>.jpg
```

Frames are scaled to 320 px wide, because palette extraction doesn't need full resolution, and 320 px keeps the median-cut step fast.

### Step C: Median-Cut Quantization

Quantize the sampled frames down to the family's palette size.

- **Algorithm** — Inline median cut in pure Python (stdlib + Pillow only, no scikit-learn).
- **Not FFmpeg** — FFmpeg has no median-cut quantizer, so the frames go to Python or ImageMagick.
- **Preferred Route** — Run on the host when Python and Pillow are available.
- **Container Route** — Use a separate container carrying Python + Pillow.
- **ImageMagick Route** — Shell out to ImageMagick's built-in median-cut quantizer.

```bash
# ImageMagick path, preferred when available, in one container layer:
docker run --rm -v /tmp/draft-background-frames:/in \
  dpokidov/imagemagick:latest \
  convert /in/*.jpg +append -resize 1024x256\! \
          -colors <N> -unique-colors txt:- > /tmp/draft-background-palette.txt
```

`<N>` is 4 for paper, 5 for floodlight, and 3 for shader, per the family-appropriate palette size. Output is a list of RGB tuples. Read them into the skill, then assign them to the family's palette slots.

- **Paper** — Sort by luminance ascending. Lightest → `basePaper`; the remaining three, darkest → middle → second-lightest, become `ink0`/`ink1`/`ink2`.
  - This is the dark-on-light "mist" inversion strategy by default, for crisp daylight reading.
  - For light-on-dark "midnight", reverse it: darkest → `basePaper`, then ladder lightest to darkest as inks.
- **Floodlight** — Sort by luminance ascending. Darkest → `cBg`; the remaining four → `cShadow`/`cMid1`/`cMid2`/`cChalk` in luminance order.
- **Shader** — Sort by luminance ascending → `c1`/`c2`/`c3`.

### Step D: Crisp-and-Sharp Validation

Run a luminance-gap check after assignment.

- Compute luminance of each palette slot (`0.299*R + 0.587*G + 0.114*B`).
- Compute adjacent-slot luminance gaps.
- Reject the palette and re-roll the sample frames when the smallest gap is `< 0.04` and the two adjacent slots sit within 30° hue of each other, because such a palette collapses to fewer bands.
- For dark palettes (max luminance `< 0.3`), require the two non-darkest bands to sit in different hue families, per the deep-dive's "compensate tight luminance with wide hue separation" rule.

### Step E: Palette-Descriptor Naming

Derive a 1-3-token snake_case `<palette-descriptor>` from the dominant non-ground color.

- **Dominant Hue → Noun** — `amber`, `forest`, `dusk`, `indigo`, `chalk`, `sodium`, `cool`
- **Dominant Luminance → Adjective** — `midnight`, `mist`, `warm`, `dusk`, `noon`
- **Optional Sport Hint From the Project Slug** — `squash`, `padel`, `tennis`. Never the venue.

Examples: `tennis_dusk`, `squash_warm`, `cool_midnight`, `sodium_court`, `forest_chalk`, `random_indigo`.

## Palette When No Project Folder

When `<project-folder>` is omitted and the message carries no usable color cue, generate a fully-random palette per output inside the crisp-and-sharp envelope.

- Pick `N` random hues with at least 30° separation between any two.
- Assign luminance per slot so the slots land roughly equally spaced across `[0.05, 0.95]`.
- Run the same Step D validation; re-roll on failure.
- Use `random_<adjective>` as the palette descriptor (`random_dusk`, `random_indigo`).

When `<project-folder>` is omitted but the message carries color cues ("warm beige", "tennis green", "cool steel"), parse the message for color words and seed the random palette around the named anchors. Fall back to pure-random when no color words are recognized.

## Palette When Both Are Supplied

- **Locked Precedence** — The message overrides the clip palette.
- **Message Specifies Colors** ("more tennis-colored", "warmer", "cool steel") — Skip the Docker frame-sampling step entirely and use the message-driven palette path.
- **Message Absent or Carrying No Color Cue** — Use the clip-sampling path.

## Family-Selection Rule

For `amount = N`, rotate through `[paper, floodlight, shader]` in order, repeating the cycle:

- N=1 → `[paper]`
- N=2 → `[paper, floodlight]`
- N=3 → `[paper, floodlight, shader]`
- N=4 → `[paper, floodlight, shader, paper]`
- N=5 → `[paper, floodlight, shader, paper, floodlight]`

Restrict the rotation when the message names or excludes a family:

- "paper-style", "paper only" → all N outputs are paper
- "no shaders" → rotate `[paper, floodlight]`
- "give me a shader" → at least one shader appears

## Known Pitfalls

Found while authoring earlier sketches. Fresh-from-scratch authoring re-exposes these. The skeletons above already encode the fixes, so don't undo them when adapting the wave/displacement math.

- **Float-Threshold Band Bug** — `if (w < 0.6667)` mis-routes the top band into the middle in single-precision GLSL. Always use `int band = int(floor(w * levels + 0.5))` instead.
- **Wave Range Starvation** — `1.0 * sin(A) + 0.5 * sin(B)` followed by `w * 0.25 + 0.5` confines `w` to `[0.125, 0.875]`, so the outer bands never light up. Weights must sum to 1.0 before the `*0.5 + 0.5` rescale.
- **Bayer Shimmer** — Indexing the dither matrix per pixel position, instead of per lattice cell (`col & 3, row & 3`), makes the dither pattern shimmer instead of traveling coherently with the lattice.
- **Aspect Distortion on Portrait** — A raw `uv` fed into the warp sines produces a horizontally-stretched field on 1080×1920. Always apply `p.x *= resolution.x / resolution.y` before the field math.
- **Two `noise()` Instances Are Not Independent** — `noiseSeed()` is global. Use the `+100, +100` spatial-offset trick, never two separately-seeded noise fields.
- **Ground Texture Passes Are Forbidden in the Paper Family** — Per-pixel `random()` grain or a wide `noise()` blob overlay competes with the dot lattice and slows the sketch from <16 ms/frame to ~200 ms/frame. The background must be a single flat `background(color)` call.
- **`<Freeze>` Does Not Work for Held Last Frames** — A Remotion-side pitfall, not a Processing one, and irrelevant to this skill. Recorded here only to prevent mis-applying it.

## Execution

### 1. Parse Arguments

Apply the disambiguation rule — integer → amount, existing folder path → project, everything else → message. Compute `amount` (default 5), `project_folder` (may be null), and `message` (may be empty).

### 2. Resolve the Palette Path

- **`message` Carries Color Cues** — Message-driven palette path; skip frame sampling.
- **Otherwise, `project_folder` Is Set** — Clip-sampling palette path.
- **Otherwise** — No-reference random palette path.

### 3. Decide the Family Rotation

Apply the family-selection rule against `amount` and any family hints in `message`.

### 4. Sample Frames (Clip-Sampling Path Only)

Run Step A (enumerate action clips), then Step B (Docker FFmpeg sample) into `/tmp/draft-background-frames/`. When fewer than 3 clips survive enumeration, fall back to the no-reference random palette and emit a one-line warning.

### 5. Per-Output Authoring Loop

For each of the `amount` outputs, in family-rotation order:

1. Pick a motif from the family's catalog, and avoid repeating a motif within the same invocation.
   - **Paper** — `dots_ripple`, `isolines_drift`, `truchet_quarter_arcs`, `ink_breath`, `riso_misregister`, `strokes_flow_field`, or invent one.
   - **Floodlight** — `grid_pulse`, `hex_pulse`, `concentric_arcs`, `chevron_drift`, `delaunay_fracture`, `halftone_radial`, `hatch_lines`, `isometric_brick`, `marching_streamlines`, or invent one.
   - **Shader** — `bayer_wave`, `domain_warp`, `voronoi_breathing`, `ember_drift`, or invent one.
2. Run the palette-extraction step at the family-appropriate `N` — 4 for paper, 5 for floodlight, 3 for shader. Use median cut on the sampled frames for the clip-sampling path, message-driven colors for the message path, and random generation for the no-reference path.
3. Run the Step D validation; re-roll on failure, up to 3 re-rolls, then abort with a clear error if it never validates.
4. Derive `<palette-descriptor>` per Step E.
5. Compose the final folder name `<family>_<motif>_<palette-descriptor>_portrait`; truncate `<motif>` to fit when the name exceeds 50 characters.
6. Check for collision — when `<project>/public/backgrounds/recipe/<final-name>/` exists, append `_2`, `_3`, … until a free slot is found.
7. Create the folder and write the `.pde`, plus `data/<final-name>.glsl` for shader outputs, by filling the inlined skeleton with the chosen palette and motif math.
8. Make the motif loop seamlessly, per "Seamless Loop and Render Length" below.

## Seamless Loop and Render Length

**Every background's last frame flows into its first.** The Kit loops the background under the whole composition, so a seam would show as a jump.

- **Render Length** — The deliverable's length rounded up to the next whole 10 s. A 74.1 s deliverable gets an 80 s background.
- **One Loop Period per File** — Declare `LOOP_SECONDS` in the sketch, equal to the render length, and drive every moving value from the phase `p = (t % LOOP_SECONDS) / LOOP_SECONDS`, which runs from 0 to 1.
- **Periodic Motion Only** — Use `sin(TWO_PI * p * k)` and `cos(TWO_PI * p * k)` with a whole-number `k`. A drift speed that isn't a whole number of cycles per loop breaks the seam.
- **Noise Loops on a Circle** — Sample noise at `(cx + r * cos(TWO_PI * p), cy + r * sin(TWO_PI * p))` rather than at a time value that grows, so `p = 1` lands on the same noise as `p = 0`. In a shader, pass `p` as a uniform and apply the same circle.
- **The Check** — Frame 0 and the frame at `LOOP_SECONDS` must look the same.

## Report Findings

Show a table with one row per output:

```markdown
| # | Folder | Family | Motif | Palette Descriptor | Notes |
| - | ------ | ------ | ----- | ------------------ | ----- |
```

Close with the next step: `/render-background-visual` renders the chosen candidate with `cd <project> && ace-weaver background public/backgrounds/recipe/<chosen-folder>`. The operator deletes the rejected sketches at their leisure.

## Rules Baked In

- **No Symlinks Anywhere** — Every sketch folder is a real folder containing real files.
- **Nothing Installed on the Host** — FFmpeg comes from the project's packages, and the median cut runs in Python with Pillow or in the `dpokidov/imagemagick:latest` image. Stop with a clear error when neither is available, rather than installing a package.
- **Never Render** — This Skill is the authoring step. `/render-background-visual` renders, when the operator picks a winner.
- **Never Commit to Git** — The operator commits when satisfied.
- **Each `.pde` Filename Must Equal Its Containing Folder Name** — Processing turns both into one Java class name.
- **No `.png`, No `.mp4`, No Rendered Output** — The output set is exactly N `<sketch>.pde` files, plus N `data/<sketch>.glsl` files for shader outputs.
- **Maximum Folder Name Length: 50 Characters** — Truncate the motif token first.
- **Every Sketch Loops Seamlessly** — Per "Seamless Loop and Render Length" above.

## Idempotency and Re-Run Behaviour

- **Different Outputs on Every Run** — Identical arguments still produce different outputs, because palette extraction isn't seeded, and motif selection within a family is randomized even though the family rotation is fixed.
- **No Overwrites** — Existing sketches in `public/backgrounds/recipe/` are never overwritten; collisions resolve by a `_2`/`_3` suffix.
- **Scratch Frames** — Frame samples in `/tmp/draft-background-frames/` are scratch: safe to delete between runs, and never committed.

## Worked Examples

### Example 1: A Padel Project

User: `/draft-background-visual 30-2000-01-01-padel-north-court-group-session`

The skill samples 3 frames each from the forehand, backhand, serve, rally, and overhead clips in `public/clips/`, with b-roll excluded. Median cut quantizes the resulting ~60 frames into a 5-color floodlight palette, a 4-color paper palette, and a 3-color shader palette. It then authors 5 fresh sketches:

1. `paper_isolines_drift_court_indigo_portrait/` — 4-color paper, blue-leaning palette derived from the indoor blue padel-court footage
2. `floodlight_hex_pulse_court_indigo_portrait/` — 5-color floodlight, same palette family
3. `shader_domain_warp_court_indigo_portrait/` plus `shader_domain_warp_court_indigo_portrait/data/...glsl` — 3-color shader
4. `paper_truchet_quarter_arcs_court_indigo_portrait/` — 4-color paper, motif rotated
5. `floodlight_concentric_arcs_court_indigo_portrait/` — 5-color floodlight, motif rotated

### Example 2: No Project, Message Only

User: `/draft-background-visual 3 "warm autumn forest"`

The skill skips frame sampling and parses "warm", "autumn", and "forest" as palette anchors. It then authors 3 fresh sketches:

1. `paper_dots_ripple_autumn_warm_portrait/`
2. `floodlight_grid_pulse_forest_warm_portrait/`
3. `shader_bayer_wave_autumn_dusk_portrait/`

### Example 3: No Project, No Message

User: `/draft-background-visual`

The skill generates a fully-random crisp-and-sharp palette per output and authors 5 fresh sketches with `random_<adjective>` palette descriptors. Each palette is independent of the others, so the 5 outputs share no color theme.

## Out of Scope

- **Rendering Any Sketch to mp4** — `/render-background-visual`, which runs `ace-weaver background`. This Skill authors `.pde` source and renders nothing.
- **Generating Audio Beds** — That is `/draft-background-sound` plus `/render-background-sound`.
- **Authoring Sketches at Non-Portrait Resolutions** — This skill always emits `size(1080, 1920)`. Write landscape or square sketches by hand, or extend the skill later.
- **Modifying or Refactoring Existing Sketches** — The skill only creates new sketches at fresh folder names.
- **Color-Grading Existing Video Footage** — That happens in DaVinci Resolve, before the clips reach `public/clips/`.
- **Selecting a Winner From the N Candidates** — Operator judgement; the skill produces options, not picks.
