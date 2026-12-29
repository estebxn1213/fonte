/** The true profile of a person: six points placed on a picture taken from the side. The face reader always answers with an average nose, so depth is measured on the outline itself.
 *  Stored as forward, up pairs, any scale. No DOM: runs in tests. */
export const MARKS = ['brow', 'hollow', 'tip', 'under', 'lip', 'chin'] as const;
/** the same six places among the 468 points of the face */
export const AT = [9, 168, 4, 164, 0, 199];
/** half width of what each point carries with it, metres: a nose is narrow, a forehead is wide */
const WIDE = [0.032, 0.014, 0.013, 0.015, 0.022, 0.024], MOST = 0.012;
export const isSide = (s: unknown): s is number[] => { if (!Array.isArray(s) || s.length !== 12 || !s.every(v => Number.isFinite(v) && Math.abs(v) < 1e4)) return false; const h = s[1] - s[11]; return h > 0 && [0, 1, 2, 3, 4].every(k => s[k * 2 + 1] - s[k * 2 + 3] > 0.008 * h) && s[4] - Math.max(s[2], s[6]) > 0.02 * h; };
/** How far each of the six places must come forward on our head, metres. `at`: points on the head; `up`: height of the six places once the front picture is applied.
 *  The turn of the head on the picture is unknown: size, tilt and place are those that agree best with the heights of the front picture and with a common depth. The shape of the outline is kept as it is. */
export function ahead(side: ArrayLike<number>, at: ArrayLike<number>, up: ArrayLike<number>) {
  const A = new Float64Array(16), D = new Float64Array(4), row = (r: number[], v: number, w: number) => { for (let i = 0; i < 4; i++) { D[i] += w * r[i] * v; for (let j = 0; j < 4; j++) A[i * 4 + j] += w * r[i] * r[j]; } }, tall = side[1] - side[11], mf = AT.reduce((s, _, k) => s + side[k * 2] / 6, 0), mv = AT.reduce((s, _, k) => s + side[k * 2 + 1] / 6, 0), F = AT.map((_, k) => (side[k * 2] - mf) / tall), V = AT.map((_, k) => (side[k * 2 + 1] - mv) / tall);
  AT.forEach((i, k) => { row([V[k], F[k], 1, 0], up[k], 1 / 0.002 ** 2); row([F[k], -V[k], 0, 1], at[i * 3 + 2], 1 / (k === 2 ? 0.009 : 0.004) ** 2); });
  for (let i = 0; i < 4; i++) { let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(A[r * 4 + i]) > Math.abs(A[p * 4 + i])) p = r; for (let c = 0; c < 4; c++) [A[i * 4 + c], A[p * 4 + c]] = [A[p * 4 + c], A[i * 4 + c]]; [D[i], D[p]] = [D[p], D[i]]; for (let r = 0; r < 4; r++) { if (r === i) continue; const f = A[r * 4 + i] / A[i * 5]; for (let c = i; c < 4; c++) A[r * 4 + c] -= f * A[i * 4 + c]; D[r] -= f * D[i]; } }
  const [a, b, , t] = [0, 1, 2, 3].map(i => D[i] / A[i * 5]); return AT.map((i, k) => { const v = a * F[k] - b * V[k] + t - at[i * 3 + 2]; return MOST * Math.tanh(v / MOST); });
}
/** the six moves spread over the face: value and weight (1 on the middle line, 0 on the cheeks) for a point of the head */
export function spread(dz: number[], at: ArrayLike<number>) {
  const y = AT.map(i => at[i * 3 + 1]), mid = AT.reduce((s, i) => s + at[i * 3] / 6, 0);
  return (px: number, py: number): [number, number] => { let k = 0; while (k < 4 && py < y[k + 1]) k++; const f = Math.min(1, Math.max(0, (y[k] - py) / (y[k] - y[k + 1]))), s = k === 0 || k === 4 ? f * f * (3 - 2 * f) : f, top = Math.min(1, Math.max(0, 1 - (py - y[0]) / 0.045)), w = WIDE[k] + (WIDE[k + 1] - WIDE[k]) * f; return [dz[k] + (dz[k + 1] - dz[k]) * s, Math.exp(-(((px - mid) / w) ** 2)) * top]; };
}
