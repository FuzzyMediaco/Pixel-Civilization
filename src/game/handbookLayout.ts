export const handbookLayout = { cell: 192, gap: 3, left: 120, top: 94, footer: 5 } as const;
const { cell, gap, left, top, footer } = handbookLayout;
export const sheetSize = { width: left + (cell + gap) * 5, height: top + (cell + gap) * 4 + footer };

/** Percentage-based sprite coordinates scale to any size without decoding twenty individual images. */
export function getHandbookFrame(level: number, variant: number, columns = 5, rows = 4) {
  const width = left + (cell + gap) * columns, height = top + (cell + gap) * rows + footer;
  const x = left + (level - 1) * (cell + gap),
    y = top + variant * (cell + gap);
  return {
    backgroundSize: (width / cell) * 100 + "% " + (height / cell) * 100 + "%",
    backgroundPosition: (x / (width - cell)) * 100 + "% " + (y / (height - cell)) * 100 + "%",
  };
}
