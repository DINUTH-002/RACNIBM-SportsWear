import test from 'node:test';
import assert from 'node:assert/strict';
import {
  angleVisibility,
  computeBackdropOpacity,
  computeCenterEnvelope,
  computeTurntableDeg,
  getAngleLabel,
  smootherstep,
  wrapAngle180,
} from './choreography.ts';

test('smootherstep clamps endpoints and stays monotonic', () => {
  assert.equal(smootherstep(0.2, 0.8, 0), 0);
  assert.equal(smootherstep(0.2, 0.8, 0.2), 0);
  assert.ok(Math.abs(smootherstep(0.2, 0.8, 0.5) - 0.5) < 1e-12);
  assert.equal(smootherstep(0.2, 0.8, 0.8), 1);
  assert.equal(smootherstep(0.2, 0.8, 1), 1);
  assert.ok(smootherstep(0.2, 0.8, 0.6) > smootherstep(0.2, 0.8, 0.4));
});

test('computeCenterEnvelope lifts to 1 at center plateau and returns to 0 at endpoints', () => {
  assert.equal(computeCenterEnvelope(0), 0);
  assert.equal(computeCenterEnvelope(0.04), 0);
  assert.equal(computeCenterEnvelope(0.5), 1);
  assert.equal(computeCenterEnvelope(0.94), 0);
  assert.equal(computeCenterEnvelope(1), 0);
});

test('computeTurntableDeg spins smoothly from 0 Front to 540 Back', () => {
  assert.equal(computeTurntableDeg(0), 0);
  assert.ok(Math.abs(computeTurntableDeg(0.49) - 270) < 1e-12);
  assert.equal(computeTurntableDeg(1), 540);
});

test('angleVisibility smoothly dissolves faces before 90 degrees', () => {
  assert.equal(angleVisibility(0, 0), 1);
  assert.equal(angleVisibility(360, 0), 1);
  assert.equal(angleVisibility(90, 0), 0);
  assert.ok(angleVisibility(44, 0) > 0 && angleVisibility(44, 0) < 1);
  assert.equal(wrapAngle180(540), -180);
  assert.equal(getAngleLabel(90), 'RIGHT');
  assert.equal(getAngleLabel(180), 'BACK');
  assert.equal(getAngleLabel(270), 'LEFT');
  assert.equal(computeBackdropOpacity(0.5), 1);
  assert.equal(computeBackdropOpacity(0), 0);
  assert.equal(computeBackdropOpacity(1), 0);
});
