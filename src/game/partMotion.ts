/**
 * Keyframed motion for design parts (a rocket lifting off, a booster settling into the catch arms,
 * lightning flicker, trash tumbling into the sea). Keys are [t, dx, dy, dz, show] with t in 0..1 of
 * the loop, offsets in base voxels from the part's resting pivot, and show 0 to hide the part until
 * the next key. Between keys the motion eases in and out unless the key asks for a straight line.
 */
export type PathKey = [t: number, dx: number, dy: number, dz: number, show: number];
export interface PathMotion {
  /** Seconds per loop. */
  period: number;
  /** Phase 0..1 so several parts can share one clock but start at different moments. */
  offset?: number;
  keys: PathKey[];
  /** Interpolate at constant speed instead of easing (falling or conveyor motion). */
  linear?: boolean;
}

export interface MovingPart {
  pivot: { position: { x: number; y: number; z: number; set: (x: number, y: number, z: number) => void }; visible: boolean; rotation: Record<"x" | "y" | "z", number> };
  axis: "x" | "y" | "z";
  speed: number;
  wind: boolean;
  path?: PathMotion;
  /** Voxel size in world units for path offsets. */
  unit?: number;
  home?: [number, number, number];
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Position offset (in voxels) and visibility of a path at a given time. */
export function samplePath(path: PathMotion, seconds: number): { offset: [number, number, number]; show: boolean } {
  const keys = path.keys;
  if (!keys.length) return { offset: [0, 0, 0], show: true };
  let t = (seconds / Math.max(0.1, path.period) + (path.offset ?? 0)) % 1;
  if (t < 0) t += 1;
  let a = keys[keys.length - 1], b = keys[0], span = 1 - a[0] + b[0], into = t >= a[0] ? t - a[0] : t + 1 - a[0];
  for (let i = 0; i < keys.length - 1; i++) if (t >= keys[i][0] && t < keys[i + 1][0]) {
    a = keys[i]; b = keys[i + 1]; span = b[0] - a[0]; into = t - a[0]; break;
  }
  if (t < keys[0][0]) { a = keys[keys.length - 1]; b = keys[0]; }
  const f = span > 0 ? Math.min(1, Math.max(0, into / span)) : 0, g = path.linear ? f : smooth(f);
  return { offset: [a[1] + (b[1] - a[1]) * g, a[2] + (b[2] - a[2]) * g, a[3] + (b[3] - a[3]) * g], show: a[4] >= 0.5 };
}

/** Advance spinning and keyframed parts. Reduced motion holds every part at its resting pose. */
export function stepParts(parts: readonly MovingPart[], dt: number, seconds: number, opts: { windMul?: number; power?: number; reduced?: boolean } = {}) {
  for (const r of parts) {
    if (r.path && r.home && r.unit) {
      const { offset, show } = opts.reduced ? { offset: [0, 0, 0] as [number, number, number], show: r.path.keys[0]?.[4] !== 0 } : samplePath(r.path, seconds);
      r.pivot.position.set(r.home[0] + offset[0] * r.unit, r.home[1] + offset[1] * r.unit, r.home[2] + offset[2] * r.unit);
      r.pivot.visible = show;
    }
    if (r.speed && !opts.reduced) r.pivot.rotation[r.axis] += dt * r.speed * (r.wind ? opts.windMul ?? 1 : 1) * (opts.power ?? 1);
  }
}
