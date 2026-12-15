export interface ChartDimensions {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
}

export const DEFAULT_CHART_DIMS: ChartDimensions = {
  width: 390,
  height: 88,
  padLeft: 34,
  padRight: 8,
  padTop: 6,
  padBottom: 15,
};

export function xForIndex(index: number, count: number, dims: ChartDimensions): number {
  const plotW = dims.width - dims.padLeft - dims.padRight;
  if (count <= 1) return dims.padLeft + plotW / 2;
  return dims.padLeft + (index / (count - 1)) * plotW;
}

export function yForValue(
  value: number,
  minVal: number,
  maxVal: number,
  dims: ChartDimensions,
): number {
  const plotH = dims.height - dims.padTop - dims.padBottom;
  const span = maxVal - minVal || 1;
  const ratio = (value - minVal) / span;
  return dims.padTop + plotH * (1 - ratio);
}

export function buildPolylinePath(
  values: (number | null)[],
  minVal: number,
  maxVal: number,
  dims: ChartDimensions,
): string {
  const count = values.length;
  let d = '';
  let penDown = false;

  for (let i = 0; i < count; i += 1) {
    const v = values[i];
    if (v === null || !Number.isFinite(v)) {
      penDown = false;
      continue;
    }
    const x = xForIndex(i, count, dims).toFixed(1);
    const y = yForValue(v, minVal, maxVal, dims).toFixed(1);
    d += `${penDown ? 'L' : 'M'}${x},${y}`;
    penDown = true;
  }
  return d;
}

export function buildBandPath(
  lower: (number | null)[],
  upper: (number | null)[],
  minVal: number,
  maxVal: number,
  dims: ChartDimensions,
): string {
  const count = Math.min(lower.length, upper.length);
  const segments: string[] = [];
  let upperPts: string[] = [];
  let lowerPts: string[] = [];

  const flush = () => {
    if (upperPts.length >= 2 && lowerPts.length >= 2) {
      const combined = [...upperPts, ...lowerPts.reverse()];
      segments.push(`M${combined.join('L')}Z`);
    }
    upperPts = [];
    lowerPts = [];
  };

  for (let i = 0; i < count; i += 1) {
    const lo = lower[i];
    const hi = upper[i];
    if (lo === null || hi === null || !Number.isFinite(lo) || !Number.isFinite(hi)) {
      flush();
      continue;
    }
    const x = xForIndex(i, count, dims).toFixed(1);
    upperPts.push(`${x},${yForValue(hi, minVal, maxVal, dims).toFixed(1)}`);
    lowerPts.push(`${x},${yForValue(lo, minVal, maxVal, dims).toFixed(1)}`);
  }
  flush();

  return segments.join(' ');
}

export function computeRange(
  arrays: (number | null)[][],
  opts?: { forceMinZero?: boolean; minSpan?: number },
): [number, number] {
  let min = Infinity;
  let max = -Infinity;

  for (const arr of arrays) {
    for (const v of arr) {
      if (v !== null && Number.isFinite(v)) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return opts?.forceMinZero ? [0, 10] : [0, 100];
  }

  if (opts?.forceMinZero) {
    min = Math.min(0, min);
  }

  const minSpan = opts?.minSpan ?? 4;
  if (max - min < minSpan) {
    const mid = (max + min) / 2;
    min = opts?.forceMinZero ? 0 : mid - minSpan / 2;
    max = min + minSpan;
  }

  const pad = (max - min) * 0.1;
  return [opts?.forceMinZero ? 0 : min - pad, max + pad];
}

export function formatChartTickTime(iso: string): string {
  const d = new Date(iso.endsWith('Z') ? iso : `${iso}Z`);
  if (Number.isNaN(d.getTime())) return '';
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hour = String(d.getUTCHours()).padStart(2, '0');
  return `${day}/${hour}Z`;
}

export function indexFromPointerX(
  clientX: number,
  svgRect: DOMRect,
  count: number,
  dims: ChartDimensions,
): number {
  if (count <= 1 || svgRect.width === 0) return 0;
  const scaleX = dims.width / svgRect.width;
  const localX = (clientX - svgRect.left) * scaleX;
  const plotW = dims.width - dims.padLeft - dims.padRight;
  const ratio = Math.max(0, Math.min(1, (localX - dims.padLeft) / plotW));
  return Math.round(ratio * (count - 1));
}
