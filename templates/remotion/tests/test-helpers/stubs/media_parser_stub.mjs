// A stand-in for `@remotion/media-parser`, for the Kit's tests. The real
// `parseMedia` would fetch a file, so each test sets
// `globalThis.parseMediaStub` to answer for it, and `globalThis.parserAborts`
// counts the aborts.

export function mediaParserController() {
  return {
    abort: () => {
      globalThis.parserAborts += 1;
    },
  };
}

export const parseMedia = (options) => globalThis.parseMediaStub(options);
