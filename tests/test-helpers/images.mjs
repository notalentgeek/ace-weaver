// Builds the bytes of invented GIF, PNG, and WebP files for the image tests.
// Each file holds only what `core/image_frames.mjs` reads: the frames and
// their delays, with one pixel of placeholder picture data.

const ascii = (text) => [...text].map((c) => c.charCodeAt(0));
const u16le = (n) => [n & 0xff, (n >> 8) & 0xff];
const u24le = (n) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff];
const u32le = (n) => [...u16le(n & 0xffff), ...u16le(n >>> 16)];
const u32be = (n) => [
  (n >>> 24) & 0xff,
  (n >> 16) & 0xff,
  (n >> 8) & 0xff,
  n & 0xff,
];
const u16be = (n) => [(n >> 8) & 0xff, n & 0xff];

/**
 * Return a GIF with one frame per delay, in milliseconds. A loop extension
 * sits before the frames, so the reader must skip a block it doesn't use.
 */
export function gifBytes(delays) {
  const loop = [0x21, 0xff, 0x0b, ...ascii("NETSCAPE2.0"), 3, 1, 0, 0, 0];
  const frames = delays.flatMap((delay) => [
    ...[0x21, 0xf9, 4, 0, ...u16le(delay / 10), 0, 0],
    ...[0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0],
    ...[2, 2, 0x44, 0x01, 0],
  ]);

  return Uint8Array.from([
    ...ascii("GIF89a"),
    ...[1, 0, 1, 0, 0, 0, 0],
    ...loop,
    ...frames,
    0x3b,
  ]);
}

/** Return a PNG: a still without `delays`, or an animation with them. */
export function pngBytes(delays = null) {
  const chunk = (type, data) => [
    ...u32be(data.length),
    ...ascii(type),
    ...data,
    0,
    0,
    0,
    0,
  ];
  const header = chunk("IHDR", [...u32be(1), ...u32be(1), 8, 2, 0, 0, 0]);
  const frames =
    delays === null
      ? []
      : [
          ...chunk("acTL", [...u32be(delays.length), ...u32be(0)]),
          ...delays.flatMap((delay, i) =>
            chunk("fcTL", [
              ...u32be(i),
              ...[...u32be(1), ...u32be(1), ...u32be(0), ...u32be(0)],
              ...u16be(delay),
              ...u16be(1000),
              0,
              0,
            ]),
          ),
        ];

  return Uint8Array.from([
    ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    ...header,
    ...frames,
    ...chunk("IDAT", [0]),
    ...chunk("IEND", []),
  ]);
}

/**
 * Return a WebP: a still without `delays`, or an animation with them. Every
 * chunk body has an odd length, so the reader must skip each pad byte.
 */
export function webpBytes(delays = null) {
  const chunk = (type, data) => [
    ...ascii(type),
    ...u32le(data.length),
    ...data,
    ...(data.length % 2 === 1 ? [0] : []),
  ];
  const body =
    delays === null
      ? chunk("VP8L", [0x2f, 0, 0, 0, 0])
      : [
          ...chunk("VP8X", [0x02, 0, 0, 0, ...u24le(0), ...u24le(0)]),
          ...chunk("ANIM", [0, 0, 0, 0, 0, 0]),
          ...delays.flatMap((delay) =>
            chunk("ANMF", [
              ...[...u24le(0), ...u24le(0), ...u24le(0), ...u24le(0)],
              ...u24le(delay),
              0,
              0,
            ]),
          ),
        ];

  return Uint8Array.from([
    ...ascii("RIFF"),
    ...u32le(4 + body.length),
    ...ascii("WEBP"),
    ...body,
  ]);
}
