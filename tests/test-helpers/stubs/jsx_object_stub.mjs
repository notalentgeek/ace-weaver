// Stand-In for `react/jsx-runtime` That Keeps Each Element as a Plain Object,
// So a Test Can Read the Props of the Elements a Component Returns

export const Fragment = "Fragment";

export const jsxs = jsx;

export function jsx(type, props, key) {
  return { type, props, key };
}
