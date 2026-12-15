export const RISING_THRESHOLD_PERCENT = 20;

/** Flag an area when its latest interval is >=20% above the preceding interval. */
export function isRising(previous: number, latest: number): boolean {
  return previous > 0 && latest >= previous * (1 + RISING_THRESHOLD_PERCENT / 100);
}
