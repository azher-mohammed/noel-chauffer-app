/**
 * Minimal version comparison for the in-app update gate ("1.2.3" style
 * strings). Compares numeric parts left to right; missing parts count
 * as 0; non-numeric parts are ignored. Returns -1 when a < b, 0 when
 * equal, 1 when a > b.
 */

function parts(version: string): number[] {
  return version
    .split('.')
    .map((part) => {
      const n = parseInt(part.replace(/[^0-9].*$/, ''), 10);
      return Number.isNaN(n) ? 0 : n;
    });
}

export function compareVersions(a: string, b: string): number {
  const pa = parts(a);
  const pb = parts(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x < y) return -1;
    if (x > y) return 1;
  }
  return 0;
}
