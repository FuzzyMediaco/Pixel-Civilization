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
  /** Transient effects and alternate frames can be omitted from the still pose. */
  hideAtRest?: boolean;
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

export function restingPath(path?: PathMotion): { offset: [number, number, number]; show: boolean } {
  const first = path?.keys[0];
  return {
    offset: first ? [first[1], first[2], first[3]] : [0, 0, 0],
    show: !path?.hideAtRest && (!first || first[4] >= 0.5),
  };
}

/** Position offset (in voxels) and visibility of a path at a given time. */
export function samplePath(path: PathMotion, seconds: number): { offset: [number, number, number]; show: boolean } {
  const keys = path.keys;
  if (!keys.length) return { offset: [0, 0, 0], show: true };
  let t = (seconds / Math.max(0.1, path.period) + (path.offset ?? 0)) % 1;
  if (t < 0) t += 1;
  let low = 0, high = keys.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (keys[mid][0] <= t) low = mid + 1;
    else high = mid;
  }
  const a = keys[(low + keys.length - 1) % keys.length], b = keys[low % keys.length];
  const span = b[0] - a[0] + (low === 0 || low === keys.length ? 1 : 0);
  const into = t - a[0] + (low === 0 ? 1 : 0);
  const f = span > 0 ? Math.min(1, Math.max(0, into / span)) : 0, g = path.linear ? f : smooth(f);
  return { offset: [a[1] + (b[1] - a[1]) * g, a[2] + (b[2] - a[2]) * g, a[3] + (b[3] - a[3]) * g], show: a[4] >= 0.5 };
}

/** Advance spinning and keyframed parts. Reduced motion holds every part at its resting pose. */
export function stepParts(parts: readonly MovingPart[], dt: number, seconds: number, opts: { windMul?: number; power?: number; reduced?: boolean } = {}) {
  for (const r of parts) {
    if (r.path && r.home && r.unit) {
      const { offset, show } = opts.reduced ? restingPath(r.path) : samplePath(r.path, seconds);
      r.pivot.position.set(r.home[0] + offset[0] * r.unit, r.home[1] + offset[1] * r.unit, r.home[2] + offset[2] * r.unit);
      r.pivot.visible = show;
    }
    if (opts.reduced) r.pivot.rotation[r.axis] = 0;
    else if (r.speed) r.pivot.rotation[r.axis] += dt * r.speed * (r.wind ? opts.windMul ?? 1 : 1) * (opts.power ?? 1);
  }
}
