// The stand-in for `react/jsx-runtime` keeps each element as a plain object, so
// a test can read the props of the elements a component returns.

export const Fragment = "Fragment";

export const jsxs = jsx;

export function jsx(type, props, key) {
  return { type, props, key };
}
