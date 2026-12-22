// A stand-in for the `remotion` package, for the Kit's tests. The tests call
// the Kit's functions and never render its components, so each component
// returns nothing.

export const AbsoluteFill = () => null;

export const Audio = () => null;

export const cancelRender = () => {};

export const Composition = () => null;

export const continueRender = () => {};

export const delayRender = () => 0;

export const Img = () => null;

export const Loop = () => null;

export const OffthreadVideo = () => null;

// A stand-in for Remotion's `random(seed)`. The same seed always gives the
// same number in [0, 1), which is the property the Kit relies on.
export function random(seed) {
  let hash = 2166136261;

  for (const char of String(seed)) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  }

  return hash / 4294967296;
}

export const Sequence = () => null;

export const staticFile = (relative) => `/static/${relative}`;

export const useCurrentFrame = () => 0;

export const useVideoConfig = () => ({});

// The fades are checked against Remotion's own curve, not a copy of it.
export {
  Easing,
  interpolate,
} from "../../../node_modules/remotion/dist/esm/index.mjs";
