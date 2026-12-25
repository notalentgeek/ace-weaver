// Reads the frames of an image clip from its bytes: how many there are, and how
// long each one shows. A GIF, a WebP, and a PNG can each be a still or an
// animation, so the extension alone can't say which one a clip is.

// ------------------------------------------------------------
// Values
// ------------------------------------------------------------

// The Name a Message Calls Each Image Extension By
const FORMAT_NAMES = Object.freeze({
  gif: "GIF",
  jpeg: "JPEG",
  jpg: "JPEG",
  png: "PNG",
  webp: "WebP",
});

// First Byte of Each Kind of GIF Block
const GIF_EXTENSION = 0x21;
const GIF_GRAPHIC_CONTROL = 0xf9;
const GIF_IMAGE = 0x2c;
const GIF_TRAILER = 0x3b;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

// A browser plays a frame of 10 ms or less for 100 ms, because old GIFs were
// made with tiny delays that would otherwise play far too fast.
// `<AnimatedImage>` plays in the browser, so the length counts each frame the
// same way.
const SHORT_DELAY_MS = 10;
const SHORT_DELAY_PLAYED_MS = 100;

// ------------------------------------------------------------
// Functions
// ------------------------------------------------------------

/** Return the name a message calls an image extension by, such as `WebP`. */
export function formatName(extension) {
  return FORMAT_NAMES[extension] ?? extension.toUpperCase();
}

/**
 * Return what kind of clip an image is: `still` with one frame, `animated`
 * with more, and the format name its messages use.
 */
export function imageKind(extension, delays) {
  return {
    kind: delays.length > 1 ? "animated" : "still",
    format: formatName(extension),
  };
}

/**
 * Return the delay of every frame in milliseconds, or `null` when the bytes
 * aren't a readable file of that format.
 *
 * A still gives one frame with a delay of 0. A JPEG is always a still, so its
 * bytes aren't read.
 *
 * @param {Uint8Array} bytes
 * @param {string} extension Lowercase, without the dot.
 * @returns {number[] | null}
 */
export function frameDelays(bytes, extension) {
  if (extension === "gif") {
    return gifDelays(bytes);
  }
  if (extension === "png") {
    return pngDelays(bytes);
  }
  if (extension === "webp") {
    return webpDelays(bytes);
  }

  return [0];
}

/**
 * Return how long an animation plays in seconds, with each delay of 10 ms or
 * less counted as 100 ms, the way a browser plays it.
 *
 * `playedSeconds([0, 0, 40])` gives `0.24`.
 */
export function playedSeconds(delays) {
  const total = delays.reduce(
    (sum, delay) =>
      sum + (delay <= SHORT_DELAY_MS ? SHORT_DELAY_PLAYED_MS : delay),
    0,
  );

  return total / 1000;
}

/**
 * Return the delays of a GIF, or `null` for bytes that aren't one.
 *
 * Each image block is one frame. Its delay comes from the graphic control
 * extension before it, stored in hundredths of a second.
 */
export function gifDelays(bytes) {
  const text = String.fromCharCode(...bytes.subarray(0, 6));
  if (text !== "GIF87a" && text !== "GIF89a") {
    return null;
  }
  let at = 13 + colorTableLength(bytes[10]);
  let delay = 0;
  let ended = false;
  const delays = [];
  while (at < bytes.length) {
    const block = bytes[at];
    if (block === GIF_TRAILER) {
      ended = true;

      break;
    }
    if (block === GIF_EXTENSION) {
      if (bytes[at + 1] === GIF_GRAPHIC_CONTROL) {
        delay = (bytes[at + 4] | (bytes[at + 5] << 8)) * 10;
      }
      at = skipSubBlocks(bytes, at + 2);
    } else if (block === GIF_IMAGE) {
      delays.push(delay);
      delay = 0;
      at = skipSubBlocks(bytes, at + 11 + colorTableLength(bytes[at + 9]));
    } else {
      return null;
    }
    if (at < 0) {
      return null;
    }
  }

  // A GIF cut off before its trailer is refused, because its last frames could
  // be missing.
  if (!ended || delays.length === 0) {
    return null;
  }

  return delays;
}

/**
 * Return the delays of a PNG, or `null` for bytes that aren't one.
 *
 * A PNG without an `acTL` chunk is a still. An animated PNG has one `fcTL`
 * chunk per frame, holding the delay as a fraction of a second, where a
 * denominator of 0 means 100.
 */
export function pngDelays(bytes) {
  if (PNG_SIGNATURE.some((byte, i) => bytes[i] !== byte)) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let animated = false;
  let ended = false;
  const delays = [];
  for (let at = 8; at + 8 <= bytes.length;) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (at + 12 + length > bytes.length) {
      return null;
    }
    if (type === "acTL") {
      animated = true;
    } else if (type === "fcTL") {
      const numerator = view.getUint16(at + 28);
      const denominator = view.getUint16(at + 30) || 100;
      delays.push((numerator / denominator) * 1000);
    } else if (type === "IEND") {
      ended = true;

      break;
    }
    at += 12 + length;
  }

  // A PNG cut off before its `IEND` chunk is refused, because its last frames
  // could be missing.
  if (!ended) {
    return null;
  }

  return animated && delays.length > 0 ? delays : [0];
}

/**
 * Return the delays of a WebP, or `null` for bytes that aren't one.
 *
 * An animated WebP has one `ANMF` chunk per frame, holding the delay in
 * milliseconds as a 24-bit number. A WebP without one is a still.
 */
export function webpDelays(bytes) {
  const riff = String.fromCharCode(...bytes.subarray(0, 4));
  const webp = String.fromCharCode(...bytes.subarray(8, 12));
  if (riff !== "RIFF" || webp !== "WEBP") {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // The `RIFF` header gives the length of the rest, so a WebP shorter than that
  // was cut off, and its last frames could be missing.
  if (view.getUint32(4, true) + 8 > bytes.length) {
    return null;
  }
  const delays = [];
  for (let at = 12; at + 8 <= bytes.length;) {
    const type = String.fromCharCode(...bytes.subarray(at, at + 4));
    const length = view.getUint32(at + 4, true);
    if (at + 8 + length > bytes.length) {
      return null;
    }
    if (type === "ANMF") {
      const duration = at + 20;
      delays.push(
        bytes[duration] |
          (bytes[duration + 1] << 8) |
          (bytes[duration + 2] << 16),
      );
    }

    // A chunk with an odd length is padded with one byte.
    at += 8 + length + (length % 2);
  }

  return delays.length > 0 ? delays : [0];
}

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------

// Length of the Color Table a GIF Packed Byte Announces, or 0 for None
function colorTableLength(packed) {
  return packed & 0x80 ? 3 * 2 ** ((packed & 0x07) + 1) : 0;
}

// Return the place after a chain of GIF sub-blocks, or -1 past the end.
function skipSubBlocks(bytes, start) {
  let at = start;
  while (at < bytes.length) {
    const size = bytes[at];
    at += 1 + size;
    if (size === 0) {
      return at;
    }
  }

  return -1;
}
