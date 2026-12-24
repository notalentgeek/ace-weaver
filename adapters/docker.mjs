// Talks to Docker: whether an image exists, and building one from its recipe
// folder.

import { AceWeaverError } from "../errors.mjs";
import {
  DOCKER_BUILD_TIMEOUT_SECONDS,
  PROGRAM_TIMEOUT_SECONDS,
} from "../values.mjs";
import { ERROR } from "../log_strings.mjs";
import { runProgram } from "./program.mjs";

/**
 * Return the user a container runs as, such as `1000:1000`, so the files it
 * writes into a mounted folder belong to this user, not to root.
 */
export function dockerUser() {
  return `${process.getuid()}:${process.getgid()}`;
}

/** Return whether Docker already holds the image `tag`. */
export function imageExists(tag) {
  return (
    runProgram("docker", ["image", "inspect", tag], {
      timeoutSeconds: PROGRAM_TIMEOUT_SECONDS,
    }).status === 0
  );
}

/** Build the image `tag` from the Dockerfile in `folder`, or throw. */
export function buildImage(tag, folder) {
  const result = runProgram("docker", ["build", "-t", tag, folder], {
    timeoutSeconds: DOCKER_BUILD_TIMEOUT_SECONDS,
  });
  if (result.status !== 0) {
    throw new AceWeaverError(ERROR.dockerFailed(tag, result.reason));
  }
}
