// Compares the version numbers `ace-weaver` stamps into a project.

/**
 * Compare two versions such as `0.2.0` and `0.10.1` part by part as numbers:
 * negative when `a` is older, positive when newer, 0 when equal. A missing
 * part counts as 0.
 */
export function compareVersions(a, b) {
  const pa = String(a).split(".").map(Number);
  const pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }

  return 0;
}
