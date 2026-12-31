// ============================================================
// <Family> <Motif> <Palette>: Portrait Background
// Written for `<channel>`, Not Part of `ace-weaver`
// ============================================================
// MOTIF: A lattice of dots. A slow wave runs across the frame and makes the
// dots grow and shrink.
//
// COLORS: A muted blue, teal, and orange on a near-black ground. Sample the
// real colors from the content of the video.
//
// LOOP: Loops seamlessly every `LOOP_SECONDS`. Every moving value is driven by
// the phase `p`, which runs from 0 to 1, in whole cycles.
//
// RENDER: `ace-weaver background` sets RENDER_FRAMES, RENDER_OUTPUT, and
// RENDER_FPS. The sketch then writes its frames and exits. Without them it
// opens a window, where `s` saves a frame and the space bar pauses.
// ============================================================

// ============================================================
// Settings
// ============================================================

String MOTIF = "skeleton";
float LOOP_SECONDS = 10.0;
int SEED = 7;

float dotSpacing = 60;
float radiusHigh = 20;
float radiusLow = 4;

// Whole Waves per Loop
int waveCycles = 1;

// ============================================================
// Colors
// ============================================================

color cGround = color(14, 18, 24);

// Dot Colors, From Small to Large
color[] cDots = {
  color(44, 66, 92),   // Muted Blue
  color(52, 128, 132), // Teal
  color(214, 140, 72), // Orange
};

// ============================================================
// Setup
// ============================================================

void setup() {
  size(1080, 1920);
  smooth(8);
  noiseSeed(SEED);
  randomSeed(SEED);
  readRenderSettings();
  prepare();
}

void draw() {
  drawMotif(phase());
  saveIfRendering();
}

// ============================================================
// Motif
// ============================================================

void prepare() {
  noStroke();
}

void drawMotif(float p) {
  background(cGround);
  int cols = ceil(width / dotSpacing);
  int rows = ceil(height / dotSpacing);
  for (int row = 0; row < rows; row++) {
    for (int col = 0; col < cols; col++) {
      drawDot((col + 0.5) * dotSpacing, (row + 0.5) * dotSpacing, p);
    }
  }
}

// ============================================================
// Helpers
// ============================================================

void drawDot(float x, float y, float p) {
  float wave = sin(TWO_PI * (p * waveCycles - (x + y) / height));
  float level = wave * 0.5 + 0.5;
  int band = min((int) (level * cDots.length), cDots.length - 1);
  fill(cDots[band]);
  circle(x, y, 2 * lerp(radiusLow, radiusHigh, level));
}

// ============================================================
// Render
// ============================================================

boolean paused = false;
int pausedFrames = 0;
float renderFps = 30.0;
int renderFrames = 0;
String renderOutput = null;

void readRenderSettings() {
  String envFrames = System.getenv("RENDER_FRAMES");
  String envOutput = System.getenv("RENDER_OUTPUT");
  String envFps = System.getenv("RENDER_FPS");
  if (envFrames != null && envOutput != null) {
    renderFrames = Integer.parseInt(envFrames.trim());
    renderOutput = envOutput.trim();
  }
  if (envFps != null && envFps.trim().length() > 0) {
    renderFps = Float.parseFloat(envFps.trim());
  }
  frameRate(renderFps);
}

float phase() {
  if (paused) {
    pausedFrames++;
  }
  float seconds = (frameCount - 1 - pausedFrames) / renderFps;

  return (seconds % LOOP_SECONDS) / LOOP_SECONDS;
}

void saveIfRendering() {
  if (renderFrames > 0) {
    saveFrame(renderOutput + "/frame_####.png");
    if (frameCount >= renderFrames) {
      exit();
    }
  }
}

void keyPressed() {
  if (key == 's' || key == 'S') {
    saveFrame(MOTIF + "_####.png");
  } else if (key == ' ') {
    paused = !paused;
  }
}
