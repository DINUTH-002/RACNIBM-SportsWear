import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIZE_SPECS,
  convertMeasure,
  formatMeasureWithUnit,
  sanitizePlayerName,
  clampJerseyNumber,
  getProportionPercent,
  computeGarmentGeometry,
  buildSummaryLine,
  buildSpecSheetText,
} from './sizing';

test('convertMeasure and formatMeasureWithUnit convert inches to centimeters accurately', () => {
  assert.equal(convertMeasure(20, 'IN'), 20);
  assert.equal(convertMeasure(20, 'CM'), 50.8);
  assert.equal(formatMeasureWithUnit(20, 'IN'), '20"');
  assert.equal(formatMeasureWithUnit(20, 'CM'), '50.8 cm');
  assert.equal(formatMeasure(18.5, 'IN'), '18.5"');
});

function formatMeasure(val: number, unit: 'IN' | 'CM') {
  return formatMeasureWithUnit(val, unit);
}

test('sanitizePlayerName enforces uppercase, valid characters, and 14-char limit', () => {
  assert.equal(sanitizePlayerName('captain!@#'), 'CAPTAIN');
  assert.equal(sanitizePlayerName('abcdefghijklmnop'), 'ABCDEFGHIJKLMN');
  assert.equal(sanitizePlayerName("O'Connor 26"), "O'CONNOR 26");
});

test('clampJerseyNumber keeps numbers within 1 to 100', () => {
  assert.equal(clampJerseyNumber(0), 1);
  assert.equal(clampJerseyNumber(-5), 1);
  assert.equal(clampJerseyNumber(100), 100);
  assert.equal(clampJerseyNumber(150), 100);
  assert.equal(clampJerseyNumber('23'), 23);
  assert.equal(clampJerseyNumber('invalid'), 1);
});

test('getProportionPercent scales monotonically from XS to XXXL', () => {
  const xs = getProportionPercent('XS');
  const s = getProportionPercent('S');
  const m = getProportionPercent('M');
  const l = getProportionPercent('L');
  const xl = getProportionPercent('XL');
  const xxl = getProportionPercent('XXL');
  const xxxl = getProportionPercent('XXXL');
  assert.ok(xs < s && s < m && m < l && l < xl && xl < xxl && xxl < xxxl);
  assert.equal(xxxl, 100);
});

test('computeGarmentGeometry expands width and height monotonically across sizes', () => {
  const gXS = computeGarmentGeometry('XS');
  const gM = computeGarmentGeometry('M');
  const gXXXL = computeGarmentGeometry('XXXL');
  const widthXS = gXS.bodyRight - gXS.bodyLeft;
  const widthM = gM.bodyRight - gM.bodyLeft;
  const widthXXXL = gXXXL.bodyRight - gXXXL.bodyLeft;
  assert.ok(widthXS < widthM && widthM < widthXXXL);

  const heightXS = gXS.bodyBottom - gXS.bodyTop;
  const heightXXXL = gXXXL.bodyBottom - gXXXL.bodyTop;
  assert.ok(heightXS < heightXXXL);
  assert.ok(SIZE_SPECS.XS.chestIn < SIZE_SPECS.XXXL.chestIn);
});

test('buildSummaryLine and buildSpecSheetText produce structured telemetry strings', () => {
  const summary = buildSummaryLine({
    size: 'M',
    unit: 'IN',
    playerName: 'CAPTAIN',
    jerseyNumber: 10,
  });
  assert.equal(summary, 'Size M • Chest 20" × Height 27.5" • CAPTAIN #10');

  const sheet = buildSpecSheetText({
    size: 'XL',
    unit: 'CM',
    playerName: 'STUDIO',
    jerseyNumber: 7,
    finish: 'gold',
  });
  assert.match(sheet, /Metallic Gold Foil/);
  assert.match(sheet, /STUDIO/);
  assert.match(sheet, /#7/);
  assert.match(sheet, /59\.7 cm/);
  assert.match(sheet, /74\.9 cm/);
});
