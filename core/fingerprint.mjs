// Decides what a rendered batch depends on. The fingerprint changes when
// something the batch shows or plays changes, so an old batch is never taken
// for a new one.

import { createHash } from "node:crypto";

/**
 * Return a short code that stands for everything one batch is made from.
 *
 * `timeline` is the deliverable's scene file, and `stamps(file)` returns a
 * short text that changes with a file of `public/`. `shared` is what every
 * batch depends on, such as the Kit and the frame rate, and `signOff` is what
 * only the sign-off shows. A scene counts for a batch when it comes within
 * `margin` frames of it, because a scene slides in before it starts. So an
 * edited scene costs only its own batches.
 */
export function batchFingerprint({
  job,
  margin,
  shared,
  signOff,
  stamps,
  timeline,
}) {
  const first = job.start - margin;
  const last = job.start + job.count + margin;
  const near = timeline.scenes.filter(
    (scene) => scene.comp_start_frame < last && scene.comp_end_frame > first,
  );

  // The sign-off is cut to, and never slides in, so it needs no margin.
  const showsSignOff = timeline.scenes.some(
    (scene) =>
      scene.layout === "sign-off" &&
      scene.comp_start_frame < job.start + job.count &&
      scene.comp_end_frame > job.start,
  );
  const parts = JSON.stringify({
    count: job.count,
    start: job.start,
    shared,
    title: timeline.title,
    background: mediaStamp(timeline.background, stamps),
    bed: mediaStamp(timeline.bed, stamps),

    // The bed's volume and the slides follow from the shape of the whole video.
    shape: timeline.scenes.map(({ tiles: _tiles, ...scene }) => scene),
    tiles: near.flatMap((scene) =>
      scene.tiles.map((tile) => [tile, stamps(tile.clip_path)]),
    ),
    signOff: showsSignOff ? signOff : null,
  });

  return createHash("sha256").update(parts).digest("hex");
}

function mediaStamp(file, stamps) {
  return typeof file === "string" ? [file, stamps(file)] : null;
}
