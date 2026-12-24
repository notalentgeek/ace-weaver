// Reads and writes PCM WAV files as one `Int32Array` per channel.

import { AceWeaverError } from "../errors.mjs";
import { ERROR } from "../log_strings.mjs";

const PCM_TAG = 1;

// `WAVE_FORMAT_EXTENSIBLE`, which SuperCollider writes for 24-bit files.
const EXTENSIBLE_TAG = 0xfffe;

const READABLE_BITS = Object.freeze([16, 24, 32]);

/**
 * Read a PCM WAV file into its format and its channels. Accepts the plain PCM
 * tag and `WAVE_FORMAT_EXTENSIBLE`, at 16, 24, or 32 bits.
 */
export function parseWav(buffer) {
  const { format, data } = readChunks(buffer);
  checkFormat(format);
  const bytes = format.bits / 8;
  const frames = Math.floor(data.length / (bytes * format.channels));
  const channels = Array.from(
    { length: format.channels },
    () => new Int32Array(frames),
  );
  for (let i = 0; i < frames; i += 1) {
    for (let c = 0; c < format.channels; c += 1) {
      channels[c][i] = data.readIntLE((i * format.channels + c) * bytes, bytes);
    }
  }

  return { format, channels };
}

/** Return the `fmt` fields and the `data` bytes of a RIFF WAVE file. */
export function readChunks(buffer) {
  if (
    buffer.toString("ascii", 0, 4) !== "RIFF" ||
    buffer.toString("ascii", 8, 12) !== "WAVE"
  ) {
    throw new AceWeaverError(ERROR.bedNotWav);
  }
  let format = null;
  let data = null;
  for (let at = 12; at + 8 <= buffer.length;) {
    const id = buffer.toString("ascii", at, at + 4);
    const size = buffer.readUInt32LE(at + 4);
    if (id === "fmt ") {
      format = {
        tag: buffer.readUInt16LE(at + 8),
        channels: buffer.readUInt16LE(at + 10),
        sampleRate: buffer.readUInt32LE(at + 12),
        bits: buffer.readUInt16LE(at + 22),
      };
    } else if (id === "data") {
      data = buffer.subarray(at + 8, at + 8 + size);
    }

    // A chunk of odd size is followed by one padding byte.
    at += 8 + size + (size % 2);
  }
  if (format === null || data === null) {
    throw new AceWeaverError(ERROR.bedNoChunks);
  }

  return { format, data };
}

/** Throw an `AceWeaverError` when the format isn't integer PCM it can read. */
export function checkFormat(format) {
  if (format.tag !== PCM_TAG && format.tag !== EXTENSIBLE_TAG) {
    throw new AceWeaverError(ERROR.bedNotPcm(format.tag));
  }
  if (!READABLE_BITS.includes(format.bits)) {
    throw new AceWeaverError(ERROR.bedBits(format.bits));
  }
}

/** Write channels of integer samples as a plain PCM WAV file. */
export function encodeWav({ format, channels }) {
  const bytes = format.bits / 8;
  const frames = channels[0].length;
  const out = wavHeader(
    format,
    channels.length,
    frames * channels.length * bytes,
  );
  for (let i = 0; i < frames; i += 1) {
    for (let c = 0; c < channels.length; c += 1) {
      out.writeIntLE(
        channels[c][i],
        44 + (i * channels.length + c) * bytes,
        bytes,
      );
    }
  }

  return out;
}

/** Return a buffer holding the 44-byte header, with room for `dataSize`. */
function wavHeader(format, channelCount, dataSize) {
  const bytes = format.bits / 8;
  const out = Buffer.alloc(44 + dataSize);
  out.write("RIFF", 0, "ascii");
  out.writeUInt32LE(36 + dataSize, 4);
  out.write("WAVEfmt ", 8, "ascii");
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(PCM_TAG, 20);
  out.writeUInt16LE(channelCount, 22);
  out.writeUInt32LE(format.sampleRate, 24);
  out.writeUInt32LE(format.sampleRate * channelCount * bytes, 28);
  out.writeUInt16LE(channelCount * bytes, 32);
  out.writeUInt16LE(format.bits, 34);
  out.write("data", 36, "ascii");
  out.writeUInt32LE(dataSize, 40);

  return out;
}
