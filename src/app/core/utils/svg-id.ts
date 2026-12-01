let nextSvgId = 0;

/** An id of its own for an inline svg's <defs> (a gradient, a clip): one shared id would break every
 * copy when the first one to declare it is hidden (display: none). */
export function svgId(prefix: string): string {
  return `${prefix}-${nextSvgId++}`;
}
