// Takes file names apart.

/** Split `name` into its stem and its lowercase extension without the dot. */
export function splitName(name) {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) {
    return { stem: name, extension: "" };
  }

  return {
    stem: name.slice(0, dot),
    extension: name.slice(dot + 1).toLowerCase(),
  };
}
