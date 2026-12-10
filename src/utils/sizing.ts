export type SizeCode = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL';
export type UnitSystem = 'IN' | 'CM';
export type ViewSide = 'front' | 'back';
export type PrintFinish = 'matte' | 'gold';
export type HotspotId = 'chest' | 'length' | 'collar';

export interface SizeSpec {
  code: SizeCode;
  label: string;
  chestIn: number;
  lengthIn: number;
  shoulderIn: number;
  sleeveIn: number;
  collarIn: number;
  fitNote: string;
  scaleX: number;
  scaleY: number;
}

export const SIZE_ORDER: readonly SizeCode[] = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  'XXXL',
] as const;

export const SIZE_SPECS: Record<SizeCode, SizeSpec> = {
  XS: {
    code: 'XS',
    label: 'Extra Small',
    chestIn: 17.0,
    lengthIn: 25.5,
    shoulderIn: 15.8,
    sleeveIn: 7.5,
    collarIn: 6.2,
    fitNote: 'Compact athletic fit',
    scaleX: 0.83,
    scaleY: 0.86,
  },
  S: {
    code: 'S',
    label: 'Small',
    chestIn: 18.5,
    lengthIn: 26.5,
    shoulderIn: 17.0,
    sleeveIn: 8.0,
    collarIn: 6.5,
    fitNote: 'Trim athletic drape',
    scaleX: 0.89,
    scaleY: 0.91,
  },
  M: {
    code: 'M',
    label: 'Medium',
    chestIn: 20.0,
    lengthIn: 27.5,
    shoulderIn: 18.2,
    sleeveIn: 8.5,
    collarIn: 6.8,
    fitNote: 'Classic tailored silhouette',
    scaleX: 0.96,
    scaleY: 0.96,
  },
  L: {
    code: 'L',
    label: 'Large',
    chestIn: 21.5,
    lengthIn: 28.5,
    shoulderIn: 19.4,
    sleeveIn: 9.0,
    collarIn: 7.0,
    fitNote: 'Balanced matchday cut',
    scaleX: 1.03,
    scaleY: 1.01,
  },
  XL: {
    code: 'XL',
    label: 'Extra Large',
    chestIn: 23.5,
    lengthIn: 29.5,
    shoulderIn: 20.6,
    sleeveIn: 9.5,
    collarIn: 7.3,
    fitNote: 'Relaxed broad-shoulder cut',
    scaleX: 1.1,
    scaleY: 1.06,
  },
  XXL: {
    code: 'XXL',
    label: '2X Large',
    chestIn: 25.5,
    lengthIn: 30.5,
    shoulderIn: 21.8,
    sleeveIn: 10.0,
    collarIn: 7.5,
    fitNote: 'Generous stadium fit',
    scaleX: 1.17,
    scaleY: 1.11,
  },
  XXXL: {
    code: 'XXXL',
    label: '3X Large',
    chestIn: 27.5,
    lengthIn: 31.5,
    shoulderIn: 23.0,
    sleeveIn: 10.5,
    collarIn: 7.8,
    fitNote: 'Oversized stadium fit',
    scaleX: 1.23,
    scaleY: 1.16,
  },
};

export const QUICK_NAMES = ['CAPTAIN', 'STUDIO', 'MVP'] as const;
export const QUICK_NUMBERS = [7, 9, 10, 23] as const;

export const DEFAULT_CONFIG = {
  size: 'M' as SizeCode,
  unit: 'IN' as UnitSystem,
  view: 'front' as ViewSide,
  playerName: '',
  jerseyNumber: 7,
  finish: 'gold' as PrintFinish,
};

export function convertMeasure(inches: number, unit: UnitSystem): number {
  if (unit === 'IN') {
    return Math.round(inches * 10) / 10;
  }
  return Math.round(inches * 2.54 * 10) / 10;
}

export function formatNumericValue(value: number, unit: UnitSystem): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

export function formatMeasureWithUnit(inches: number, unit: UnitSystem): string {
  const val = convertMeasure(inches, unit);
  const numStr = formatNumericValue(val, unit);
  return unit === 'IN' ? `${numStr}"` : `${numStr} cm`;
}

export function sanitizePlayerName(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9 .\-']/g, '')
    .slice(0, 14);
}

export function clampJerseyNumber(raw: number | string): number {
  const parsed = typeof raw === 'number' ? raw : parseInt(raw, 10);
  if (Number.isNaN(parsed)) {
    return 1;
  }
  return Math.min(100, Math.max(1, Math.trunc(parsed)));
}

export function formatJerseyNumber(num: number): string {
  return String(clampJerseyNumber(num));
}

export function formatBadgeNumber(num: number): string {
  const clamped = clampJerseyNumber(num);
  return clamped < 10 ? `0${clamped}` : String(clamped);
}

export function getProportionPercent(size: SizeCode): number {
  const minChest = SIZE_SPECS.XS.chestIn;
  const maxChest = SIZE_SPECS.XXXL.chestIn;
  const current = SIZE_SPECS[size].chestIn;
  const ratio = (current - minChest) / (maxChest - minChest);
  return Math.round((0.18 + ratio * 0.82) * 100);
}

export interface GarmentGeometry {
  bodyLeft: number;
  bodyRight: number;
  bodyTop: number;
  bodyBottom: number;
  chestY: number;
  sleeveLeftOuterX: number;
  sleeveRightOuterX: number;
  shoulderY: number;
  collarWidthHalf: number;
  centerX: number;
}

export function computeGarmentGeometry(size: SizeCode): GarmentGeometry {
  const spec = SIZE_SPECS[size];
  const centerX = 240;
  const baseHalfBody = 86;
  const baseHalfSleeve = 148;
  const baseHeight = 270;

  const halfBody = baseHalfBody * spec.scaleX;
  const halfSleeve = baseHalfSleeve * (0.94 + (spec.scaleX - 1) * 0.72);
  const totalHeight = baseHeight * spec.scaleY;

  const bodyTop = 216 - totalHeight * 0.5;
  const bodyBottom = 216 + totalHeight * 0.5;
  const shoulderY = bodyTop + 28 * spec.scaleY;
  const chestY = bodyTop + 98 * spec.scaleY;
  const collarWidthHalf = 34 * (0.95 + (spec.scaleX - 1) * 0.35);

  return {
    bodyLeft: Math.round((centerX - halfBody) * 10) / 10,
    bodyRight: Math.round((centerX + halfBody) * 10) / 10,
    bodyTop: Math.round(bodyTop * 10) / 10,
    bodyBottom: Math.round(bodyBottom * 10) / 10,
    chestY: Math.round(chestY * 10) / 10,
    sleeveLeftOuterX: Math.round((centerX - halfSleeve) * 10) / 10,
    sleeveRightOuterX: Math.round((centerX + halfSleeve) * 10) / 10,
    shoulderY: Math.round(shoulderY * 10) / 10,
    collarWidthHalf: Math.round(collarWidthHalf * 10) / 10,
    centerX,
  };
}

export function buildSummaryLine(params: {
  size: SizeCode;
  unit: UnitSystem;
  playerName: string;
  jerseyNumber: number;
}): string {
  const spec = SIZE_SPECS[params.size];
  const w = formatMeasureWithUnit(spec.chestIn, params.unit);
  const h = formatMeasureWithUnit(spec.lengthIn, params.unit);
  const namePart = params.playerName.trim() || 'CUSTOM';
  const numPart = formatJerseyNumber(params.jerseyNumber);
  return `Size ${params.size} • Chest ${w} × Height ${h} • ${namePart} #${numPart}`;
}

export function buildSpecSheetText(params: {
  size: SizeCode;
  unit: UnitSystem;
  playerName: string;
  jerseyNumber: number;
  finish: PrintFinish;
}): string {
  const spec = SIZE_SPECS[params.size];
  const chest = formatMeasureWithUnit(spec.chestIn, params.unit);
  const length = formatMeasureWithUnit(spec.lengthIn, params.unit);
  const sleeve = formatMeasureWithUnit(spec.sleeveIn, params.unit);
  const finishLabel = params.finish === 'gold' ? 'Metallic Gold Foil' : 'Standard Matte';
  const namePart = params.playerName.trim() || 'NONE';

  return [
    'ROTARACT NIBM 2026 — OFFICIAL JERSEY SPEC SHEET',
    '================================================',
    `Garment:       Classic Tailored Fit (Sublimated Performance Mesh)`,
    `Selected Size: ${spec.code} (${spec.label})`,
    `Chest Width:   ${chest} (Armpit to armpit flat)`,
    `T-Shirt Height:${length} (High shoulder point to hem)`,
    `Sleeve Length: ${sleeve}`,
    `Player Name:   ${namePart}`,
    `Jersey Number: #${formatJerseyNumber(params.jerseyNumber)}`,
    `Print Finish:  ${finishLabel}`,
  ].join('\n');
}
