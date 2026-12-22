// A stand-in for `react/jsx-runtime`, for the Kit's tests. The tests never
// render a component, so every element is nothing.

export const Fragment = null;

export const jsxs = jsx;

export function jsx() {
  return null;
}
