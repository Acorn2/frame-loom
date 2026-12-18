import type {EditorialElement, EditorialShot} from './schema';

export function editorialChartLayout(element: EditorialElement, count: number) {
  const top = element.fontSize * 1.4 + element.valueSize * 1.4 + 20;
  const bottom = element.bodySize * 2.8 + 24;
  const width = element.width - element.axisWidth - 10;
  return {x: element.axisWidth, y: top, width, height: element.height - top - bottom,
    baseline: element.height - bottom, cell: width / count, barWidth: width / count * element.barWidth};
}

// The accent series is the second bar of a validated zero-based unit chart.
export function sourceBar(shot: EditorialShot, key: string, total: number) {
  const box = shot.elements[key]!, plot = editorialChartLayout(box, 2);
  const height = total / shot.charts[key]!.domain.max * plot.height;
  return {x: box.x + plot.x + plot.cell * 1.5 - plot.barWidth / 2, y: box.y + plot.baseline - height,
    width: plot.barWidth, height};
}
