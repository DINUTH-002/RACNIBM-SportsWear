import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_RESERVATIONS,
  getReservationStats,
  pickRandomAvailableNumber,
  reserveJerseyNumber,
  validateReservationInput,
} from './reservation';

test('INITIAL_RESERVATIONS starts with 6 reserved and 94 available out of 100', () => {
  const stats = getReservationStats(INITIAL_RESERVATIONS);
  assert.equal(stats.total, 100);
  assert.equal(stats.reservedCount, 6);
  assert.equal(stats.availableCount, 94);
  assert.equal(stats.reservedRatioPct, 6);
});

test('validateReservationInput rejects empty fields and pre-reserved numbers', () => {
  const emptyName = validateReservationInput({
    fullName: ' ',
    jerseyName: 'KAVINDU',
    jerseyNumber: 7,
    reservations: INITIAL_RESERVATIONS,
  });
  assert.equal(emptyName.valid, false);
  assert.equal(emptyName.field, 'fullName');

  const takenNum = validateReservationInput({
    fullName: 'Alex Morgan',
    jerseyName: 'KAVINDU',
    jerseyNumber: 10,
    reservations: INITIAL_RESERVATIONS,
  });
  assert.equal(takenNum.valid, false);
  assert.equal(takenNum.field, 'jerseyNumber');
  assert.match(takenNum.error ?? '', /already reserved/i);
});

test('reserveJerseyNumber enforces single-owner rule and updates stats', () => {
  const res1 = reserveJerseyNumber(INITIAL_RESERVATIONS, {
    fullName: 'Kavindu Perera',
    jerseyName: 'kavindu',
    jerseyNumber: 23,
    size: 'L',
  });
  assert.equal(res1.ok, true);
  if (!res1.ok) return;

  assert.equal(res1.reservation.jerseyName, 'KAVINDU');
  assert.equal(res1.reservation.number, 23);

  const statsAfter = getReservationStats(res1.reservations);
  assert.equal(statsAfter.availableCount, 93);
  assert.equal(statsAfter.reservedCount, 7);

  // Attempting to reserve #23 again must fail
  const res2 = reserveJerseyNumber(res1.reservations, {
    fullName: 'Someone Else',
    jerseyName: 'OTHER',
    jerseyNumber: 23,
    size: 'M',
  });
  assert.equal(res2.ok, false);
});

test('pickRandomAvailableNumber never returns a reserved number', () => {
  for (let i = 0; i < 20; i++) {
    const picked = pickRandomAvailableNumber(INITIAL_RESERVATIONS, 7);
    assert.ok(picked !== null && picked >= 1 && picked <= 100);
    assert.equal(Boolean(INITIAL_RESERVATIONS[picked]), false);
  }
});
