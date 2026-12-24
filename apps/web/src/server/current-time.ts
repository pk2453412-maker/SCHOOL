import "server-only";

/** Read wall-clock time in server code without exposing a render-time impurity to components. */
export function currentEpochMilliseconds(): number {
  return Date.now();
}
