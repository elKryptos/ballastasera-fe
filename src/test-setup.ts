/** Before every spec (angular.json, test.setupFiles): what Spartan's lists ask the browser for as they open,
 * and jsdom doesn't have. */
globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};
Element.prototype.scrollIntoView ??= () => undefined;
