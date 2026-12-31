import { reducedMotion } from './reduced-motion';

/** How long an .ev-dialog takes to close, in ms: --dialog-out (styles.css), its own transition's; with "Riduci
 * movimento", nothing. In a test, without the styles, nothing either. */
export function dialogOutMs(): number {
  if (reducedMotion()) return 0;
  const value = getComputedStyle(document.documentElement).getPropertyValue('--dialog-out').trim();
  return (parseFloat(value) || 0) * (value.endsWith('ms') ? 1 : 1000);
}
