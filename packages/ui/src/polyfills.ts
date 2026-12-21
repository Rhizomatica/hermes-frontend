/**
 * Functions the station's touchscreen browser lacks (Chromium 87, Qt 5
 * WebEngine). The `browserslist` in the root package.json makes the build
 * convert newer syntax, but it does not add missing functions.
 *
 * Array.prototype.at (Chromium 92): Next.js calls it to handle redirects.
 */
if (!Array.prototype.at) {
  Object.defineProperty(Array.prototype, 'at', {
    configurable: true,
    writable: true,
    value: function at<T>(this: T[], index: number): T | undefined {
      const i = Math.trunc(index) || 0;
      return this[i < 0 ? this.length + i : i];
    },
  });
}

export {};
