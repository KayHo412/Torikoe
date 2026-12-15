export const RISING_THRESHOLD_PERCENT = 20;
export const MIN_BASELINE_FOR_RISE = 15;

/**
 * Flag an area when its latest 15-minute sample is at least 20% above the preceding
 * sample and the baseline is large enough to avoid low-count noise.
 */
export function isRising(previous: number, latest: number): boolean {
  return previous >= MIN_BASELINE_FOR_RISE && latest >= previous * (1 + RISING_THRESHOLD_PERCENT / 100);
}
