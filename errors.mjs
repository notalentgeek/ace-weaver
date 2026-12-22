// `ace-weaver` raises two errors on purpose. Each one carries the exit status
// that `ace-weaver` ends with. Any other error, such as a full disk, has none,
// and `ace_weaver.mjs` ends with 1.

/** Failure While Carrying Out a Valid Request */
export class AceWeaverError extends Error {
  exitStatus = 1;
}

/** Mistake on the Command Line */
export class UsageError extends Error {
  exitStatus = 2;
}
