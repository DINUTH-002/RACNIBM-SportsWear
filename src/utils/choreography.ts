export function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Ken Perlin C2-continuous quintic smootherstep:
 * zero velocity and zero acceleration at both edge0 and edge1.
 */
export function smootherstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function wrapAngle180(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

/**
 * Smooth C2 crossfade visibility for each 90-degree face on the 360° turntable.
 * Faces stay crisp within ±24° and dissolve smoothly before reaching ±64°.
 */
export function angleVisibility(deg: number, centerDeg: number): number {
  const diff = Math.abs(wrapAngle180(deg - centerDeg));
  return 1 - smootherstep(24, 64, diff);
}

export function getAngleLabel(deg: number): string {
  const norm = ((deg % 360) + 360) % 360;
  if (norm < 45 || norm >= 315) return 'FRONT';
  if (norm < 135) return 'RIGHT';
  if (norm < 225) return 'BACK';
  return 'LEFT';
}

/**
 * Smooth bell envelope that lifts the jersey into the center showcase
 * (0.04 -> 0.34), holds cleanly at screen center (0.34 -> 0.66),
 * and lands smoothly back into Stage 2 (0.66 -> 0.94).
 */
export function computeCenterEnvelope(progress: number): number {
  return smootherstep(0.04, 0.34, progress) * (1 - smootherstep(0.66, 0.94, progress));
}

export function computeBackdropOpacity(progress: number): number {
  return smootherstep(0.05, 0.24, progress) * (1 - smootherstep(0.74, 0.94, progress));
}

export function computeTurntableDeg(progress: number): number {
  return 540 * smootherstep(0.04, 0.94, progress);
}
