// Paper Dots Ripple Night — Portrait
//
// Two perpendicular sine ripples over a dot lattice, on a near-black ground.
// The inks are the backboard green, the court's red-brown, and the racket's
// lime, sampled from a night serve clip.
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

color basePaper = color(6, 10, 9);
color ink0      = color(42, 58, 52);   // small dots, backboard green
color ink1      = color(128, 84, 70);  // mid dots, court red-brown
color ink2      = color(186, 222, 96); // large dots, racket lime

float flowScale  = 0.0035;
float flowRadius = 0.9;
float flowAmp    = 6.0;

// Whole cycles per loop, so the ripples meet themselves at the seam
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
      float dx = (nX - 0.5) * 2.0 * flowAmp;
      float dy = (nY - 0.5) * 2.0 * flowAmp;
      float x = xi + dx;
      float y = yi + dy;

      // Two perpendicular ripples; the weights sum to 1 before the rescale.
      float w = sin(x * 0.013 + TWO_PI * p * waveACycles) * 0.6
              + sin(y * 0.011 - TWO_PI * p * waveBCycles) * 0.4;
      w = w * 0.5 + 0.5;

      // Bayer threshold indexed per lattice cell, not per pixel
      int bi = (col & 3) + (row & 3) * 4;
      float threshold = (bayer[bi] + 0.5) / 16.0 - 0.5;
      w += threshold / levels;
      w = constrain(w, 0, 0.9999);

      // Posterize as an integer index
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
    saveFrame("paper_dots_ripple_night_portrait_####.png");
  } else if (key == ' ') {
    if (paused) tFrozen += millis() / 1000.0 - tFrozen;
    paused = !paused;
  }
}
