/** A newer request (or cleanup) invalidates all earlier completions. */
export function latestRequest() {
  let generation = 0;
  return {
    begin() {
      const current = ++generation;
      return () => current === generation;
    },
    invalidate() { ++generation; },
  };
}