/** Identify phone-sized touch viewports, including landscape. Desktop mode still
 * uses CSS pixels, so a dense phone display receives the same workload budget. */
export function usesPhoneGraphics(): boolean {
  return typeof window !== "undefined" && navigator.maxTouchPoints > 0 &&
    Math.min(window.innerWidth, window.innerHeight) <= 650 && window.matchMedia("(any-pointer: coarse)").matches;
}

export const PHONE_MESH_CACHE_BYTES = 20 * 1024 * 1024;
export const PHONE_PARCEL_GPU_BYTES = 52 * 1024 * 1024;

export function phonePixelRatio(width: number, height: number, nativeRatio: number, reduced: boolean): number {
  const max = reduced ? .9 : 1.35;
  return Math.min(nativeRatio, max, Math.sqrt(630_000 / Math.max(1, width * height)));
}

/** Full refresh during input on a device that can finish the frames. Idle
 * motion uses a steady cadence so high-refresh displays do less work. */
export function phoneFrameInterval(active: boolean): number {
  return 1000 / (active ? 60 : 30);
}
