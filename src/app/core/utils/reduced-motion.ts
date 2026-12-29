/** "Riduci movimento" is on: things go where they end up, at once. False in a test, without matchMedia. */
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
