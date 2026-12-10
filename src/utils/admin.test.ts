import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_ORDERS,
  computeAdminOrderSummary,
  filterAdminOrders,
  toPublicSlot,
  validateReservationInput,
} from './reservation';
import {
  issueAdminToken,
  revokeAdminBearerHeader,
  verifyAdminBearerHeader,
  verifyAdminLogin,
} from '../../server/adminAuth.ts';

test('toPublicSlot strips customer email, phone, and notes', () => {
  const slot = toPublicSlot(INITIAL_ORDERS[0]) as unknown as Record<string, unknown>;
  assert.equal(slot.number, 8);
  assert.equal(slot.fullName, 'Marcus Vance');
  assert.equal('email' in slot, false);
  assert.equal('phone' in slot, false);
  assert.equal('notes' in slot, false);
});

test('computeAdminOrderSummary counts sizes, finishes, pickups, and statuses accurately', () => {
  const summary = computeAdminOrderSummary(INITIAL_ORDERS);
  assert.equal(summary.totalOrders, 6);
  assert.equal(summary.bySize.M, 3);
  assert.equal(summary.bySize.L, 1);
  assert.equal(summary.byFinish.gold, 4);
  assert.equal(summary.byFinish.matte, 2);
  assert.equal(summary.byPickup['Club Pickup'], 6);
  assert.equal(summary.byPickup['Courier Delivery'], 0);
  assert.equal(summary.byStatus.Confirmed, 2);
});

test('filterAdminOrders matches order code, email, size, and status', () => {
  const byQuery = filterAdminOrders(INITIAL_ORDERS, { query: 'sora.t@racnibm.lk' });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].number, 11);

  const bySizeAndStatus = filterAdminOrders(INITIAL_ORDERS, {
    size: 'M',
    status: 'Confirmed',
  });
  assert.equal(bySizeAndStatus.length, 2);
});

test('validateReservationInput enforces email and phone when requireContact is true', () => {
  const badEmail = validateReservationInput({
    fullName: 'Alex Morgan',
    jerseyName: 'MORGAN',
    jerseyNumber: 22,
    reservations: {},
    email: 'invalid-email',
    phone: '+94 77 123 4567',
    requireContact: true,
  });
  assert.equal(badEmail.valid, false);
  assert.equal(badEmail.field, 'email');

  const badPhone = validateReservationInput({
    fullName: 'Alex Morgan',
    jerseyName: 'MORGAN',
    jerseyNumber: 22,
    reservations: {},
    email: 'alex@racnibm.lk',
    phone: '123',
    requireContact: true,
  });
  assert.equal(badPhone.valid, false);
  assert.equal(badPhone.field, 'phone');

  const validOrder = validateReservationInput({
    fullName: 'Alex Morgan',
    jerseyName: 'MORGAN',
    jerseyNumber: 22,
    reservations: {},
    email: 'alex@racnibm.lk',
    phone: '+94 77 123 4567',
    requireContact: true,
  });
  assert.equal(validOrder.valid, true);
});

test('adminAuth verifies env credentials and issues/revokes bearer tokens', () => {
  const prevEmail = process.env.ADMIN_EMAIL;
  const prevPass = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_EMAIL = 'admin@racnibm.lk';
  process.env.ADMIN_PASSWORD = 'test-pass-value';
  try {
    const ok = verifyAdminLogin({
      email: 'ADMIN@racnibm.lk',
      password: 'test-pass-value',
    });
    assert.equal(ok.ok, true);

    const bad = verifyAdminLogin({
      email: 'admin@racnibm.lk',
      password: 'wrong',
    });
    assert.equal(bad.ok, false);

    const { token } = issueAdminToken('admin@racnibm.lk');
    assert.equal(verifyAdminBearerHeader(`Bearer ${token}`).valid, true);
    assert.equal(verifyAdminBearerHeader(`Bearer ${token}tampered`).valid, false);

    revokeAdminBearerHeader(`Bearer ${token}`);
    assert.equal(verifyAdminBearerHeader(`Bearer ${token}`).valid, false);
  } finally {
    if (prevEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = prevEmail;
    if (prevPass === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = prevPass;
  }
});
