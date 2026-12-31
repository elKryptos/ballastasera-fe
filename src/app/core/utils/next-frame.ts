/** On the next frame, once what just changed is laid out: in a test or on the server, never (nothing to scroll). */
export function onNextFrame(run: () => void): void {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
}
