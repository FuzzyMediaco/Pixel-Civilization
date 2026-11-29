const rhythms = [
  [[1, 2.25, 1], [1, 2.5, 1], [1, 1.15, 2.4, 1.15, 1], [1, 1, 1.25, 2.5, 1.25, 1, 1]],
  [[1, 2.5, 1], [1, 3.6, 1], [1, .95, 3.9, .95, 1], [1, 1.2, 4.5, 1.2, 1]],
  [[1, 2.25, 1], [1, 2.7, 1], [.8, 1.02, 2.65, 1.02, .8], [.7, .86, 1.15, 2.8, 1.15, .86, .7]],
  [[.85, 2.2, .92], [.9, 2, 1], [.8, 1.05, 2.25, 1.1, .8], [.78, 1, 1.2, 2.35, 1.25, 1, .78]],
] as const;

export function stoneBridgeSections(length: number, variant: number, tier: number) {
  const row = rhythms[variant];
  const middle = row[length < 6 ? 0 : length < 9 ? 1 : length < 12 ? 2 : 3];
  const extra = Math.max(0, Math.floor((length - 12) / 6));
  const side = Array.from({ length: extra }, () => 1);
  const widths = length < 3 ? [1] : [...side, ...middle, ...side];
  const total = widths.reduce((sum, w) => sum + w, 0);
  let distance = 0;
  const edges = [0, ...widths.map(w => Math.round((distance += w) * length * 16 / total))];
  const pier = [1.5, 1.75, 1.5, 2][variant];
  return widths.map((_, i) => {
    const low = edges[i], high = edges[i + 1];
    const center = i === Math.floor(widths.length / 2);
    const radius = Math.max(1, (high - low) / 2 - pier);
    return { low, high, pier, radius, mid: (low + high) / 2,
      crown: center || length < 6 ? -2 : tier < 7 ? -4 : -3,
      channel: center ? Math.max(0, Math.min(radius - 2, length % 2 === 0 ? 18 : 11)) : 0 };
  });
}

export type StoneBridgeSection = ReturnType<typeof stoneBridgeSections>[number];
export const stoneBridgeSpring = (bed: number) => Math.max(bed + 1, Math.min(-3, Math.round(bed * .48)));

export function stoneBridgeSoffit(section: StoneBridgeSection, variant: number, u: number, bed: number) {
  const { mid, radius, channel, crown } = section;
  const distance = Math.abs(u + .5 - mid);
  const t = Math.max(0, (distance - channel) / (radius - channel));
  if (t >= 1) return bed;
  const oval = Math.sqrt(1 - t * t);
  const curve = variant === 2 ? .24 * oval + .76 * (1 - t)
    : variant === 1 ? .55 * oval + .45 * (1 - t * t) : oval ** (variant === 3 ? .7 : .93);
  const spring = stoneBridgeSpring(bed);
  return Math.min(crown, Math.round(spring + (crown - spring) * curve));
}
