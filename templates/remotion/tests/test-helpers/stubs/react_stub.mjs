// A stand-in for the `react` package, for the Kit's tests. The hooks only run
// inside a rendered component, which the tests never do.

export const useCallback = (fn) => fn;

export const useEffect = () => {};

export const useMemo = (fn) => fn();

export const useRef = (value) => ({ current: value });

export const useState = () => [];
