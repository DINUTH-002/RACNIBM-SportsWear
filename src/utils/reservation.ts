import {
  PrintFinish,
  SIZE_SPECS,
  SizeCode,
  clampJerseyNumber,
  sanitizePlayerName,
} from './sizing';

export const TOTAL_JERSEY_NUMBERS = 100;

export type PickupMethod = 'Club Pickup' | 'Courier Delivery';

export type OrderStatus =
  | 'Confirmed'
  | 'In Production'
  | 'Ready for Pickup'
  | 'Delivered';

export const ORDER_STATUS_ORDER: readonly OrderStatus[] = [
  'Confirmed',
  'In Production',
  'Ready for Pickup',
  'Delivered',
] as const;

export interface JerseyReservation {
  orderCode: string;
  number: number;
  fullName: string;
  jerseyName: string;
  size: SizeCode;
  finish: PrintFinish;
  email: string;
  phone: string;
  pickupMethod: PickupMethod;
  notes: string;
  status: OrderStatus;
  reservedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicSlot {
  number: number;
  fullName: string;
  jerseyName: string;
  size: SizeCode;
  finish: PrintFinish;
  reservedAt: string;
}

export type ReservationMap = Record<number, PublicSlot>;

export function formatOrderCode(num: number): string {
  const clamped = clampJerseyNumber(num);
  return `RAC-2026-${String(clamped).padStart(3, '0')}`;
}

export function toPublicSlot(order: JerseyReservation): PublicSlot {
  return {
    number: order.number,
    fullName: order.fullName,
    jerseyName: order.jerseyName,
    size: order.size,
    finish: order.finish,
    reservedAt: order.reservedAt,
  };
}

export function ordersListToSlotMap(slots: PublicSlot[]): ReservationMap {
  const map: ReservationMap = {};
  for (const item of slots) {
    map[item.number] = item;
  }
  return map;
}

export const INITIAL_ORDERS: JerseyReservation[] = [
  {
    orderCode: 'RAC-2026-008',
    number: 8,
    fullName: 'Marcus Vance',
    jerseyName: 'VANCE',
    size: 'L',
    finish: 'gold',
    email: 'marcus.vance@racnibm.lk',
    phone: '+94 77 412 8890',
    pickupMethod: 'Club Pickup',
    notes: 'Batch 01 squad kit.',
    status: 'In Production',
    reservedAt: '2026-01-12',
    createdAt: '2026-01-12T09:15:00.000Z',
    updatedAt: '2026-01-14T11:30:00.000Z',
  },
  {
    orderCode: 'RAC-2026-009',
    number: 9,
    fullName: 'Elena Rostova',
    jerseyName: 'ROSTOVA',
    size: 'M',
    finish: 'gold',
    email: 'elena.rostova@racnibm.lk',
    phone: '+94 71 804 3312',
    pickupMethod: 'Club Pickup',
    notes: 'Standard Rotaract member kit.',
    status: 'Ready for Pickup',
    reservedAt: '2026-01-13',
    createdAt: '2026-01-13T10:42:00.000Z',
    updatedAt: '2026-01-16T08:20:00.000Z',
  },
  {
    orderCode: 'RAC-2026-010',
    number: 10,
    fullName: 'Mateo Silva',
    jerseyName: 'SILVA',
    size: 'M',
    finish: 'gold',
    email: 'mateo.silva@racnibm.lk',
    phone: '+94 76 551 0943',
    pickupMethod: 'Club Pickup',
    notes: 'First team crest check.',
    status: 'Confirmed',
    reservedAt: '2026-01-14',
    createdAt: '2026-01-14T14:05:00.000Z',
    updatedAt: '2026-01-14T14:05:00.000Z',
  },
  {
    orderCode: 'RAC-2026-011',
    number: 11,
    fullName: 'Sora Takahashi',
    jerseyName: 'SORA',
    size: 'S',
    finish: 'matte',
    email: 'sora.t@racnibm.lk',
    phone: '+94 77 920 1145',
    pickupMethod: 'Club Pickup',
    notes: 'Matte finish requested for training.',
    status: 'Delivered',
    reservedAt: '2026-01-15',
    createdAt: '2026-01-15T11:20:00.000Z',
    updatedAt: '2026-01-19T16:10:00.000Z',
  },
  {
    orderCode: 'RAC-2026-012',
    number: 12,
    fullName: 'Liam Brooks',
    jerseyName: 'BROOKS',
    size: 'XL',
    finish: 'gold',
    email: 'liam.brooks@racnibm.lk',
    phone: '+94 70 331 6670',
    pickupMethod: 'Club Pickup',
    notes: 'Gold metallic sleeve trim.',
    status: 'In Production',
    reservedAt: '2026-01-16',
    createdAt: '2026-01-16T15:50:00.000Z',
    updatedAt: '2026-01-18T09:00:00.000Z',
  },
  {
    orderCode: 'RAC-2026-014',
    number: 14,
    fullName: 'Nadia Chen',
    jerseyName: 'CHEN',
    size: 'M',
    finish: 'matte',
    email: 'nadia.chen@racnibm.lk',
    phone: '+94 77 618 4429',
    pickupMethod: 'Club Pickup',
    notes: 'Friday general meeting batch.',
    status: 'Confirmed',
    reservedAt: '2026-01-18',
    createdAt: '2026-01-18T17:12:00.000Z',
    updatedAt: '2026-01-18T17:12:00.000Z',
  },
];

export const INITIAL_RESERVATIONS: ReservationMap = ordersListToSlotMap(
  INITIAL_ORDERS.map(toPublicSlot),
);

export interface ReservationStats {
  total: number;
  reservedCount: number;
  availableCount: number;
  reservedRatioPct: number;
}

export function getReservationStats(reservations: ReservationMap): ReservationStats {
  const reservedCount = Object.keys(reservations).length;
  const availableCount = Math.max(0, TOTAL_JERSEY_NUMBERS - reservedCount);
  const reservedRatioPct = Math.round((reservedCount / TOTAL_JERSEY_NUMBERS) * 100);
  return {
    total: TOTAL_JERSEY_NUMBERS,
    reservedCount,
    availableCount,
    reservedRatioPct,
  };
}

export function isNumberReserved(reservations: ReservationMap, num: number): boolean {
  return Boolean(reservations[num]);
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  field?: 'fullName' | 'jerseyName' | 'jerseyNumber' | 'email' | 'phone';
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateReservationInput(params: {
  fullName: string;
  jerseyName: string;
  jerseyNumber: number | null;
  reservations: ReservationMap;
  email?: string;
  phone?: string;
  requireContact?: boolean;
}): ValidationResult {
  const trimmedFull = params.fullName.trim();
  if (trimmedFull.length < 2 || trimmedFull.length > 80) {
    return {
      valid: false,
      field: 'fullName',
      error: 'Please enter your full name (2–80 characters).',
    };
  }

  const sanitizedJersey = sanitizePlayerName(params.jerseyName).trim();
  if (sanitizedJersey.length < 1) {
    return {
      valid: false,
      field: 'jerseyName',
      error: 'Enter the name to feature on your jersey (1–14 characters).',
    };
  }

  if (
    params.jerseyNumber === null ||
    Number.isNaN(params.jerseyNumber) ||
    params.jerseyNumber < 1 ||
    params.jerseyNumber > 100
  ) {
    return {
      valid: false,
      field: 'jerseyNumber',
      error: 'Choose a jersey number between 1 and 100.',
    };
  }

  const trimmedEmail = (params.email ?? '').trim();
  if (params.requireContact) {
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      return {
        valid: false,
        field: 'email',
        error: 'Please enter a valid email address for order updates.',
      };
    }
    const trimmedPhone = (params.phone ?? '').trim();
    const digitsCount = trimmedPhone.replace(/\D/g, '').length;
    if (digitsCount < 7 || digitsCount > 15) {
      return {
        valid: false,
        field: 'phone',
        error: 'Please enter a valid contact phone or WhatsApp number.',
      };
    }
  } else if (trimmedEmail.length > 0 && !EMAIL_REGEX.test(trimmedEmail)) {
    return {
      valid: false,
      field: 'email',
      error: 'Please enter a valid email address.',
    };
  }

  const num = clampJerseyNumber(params.jerseyNumber);
  const existing = params.reservations[num];
  if (existing) {
    return {
      valid: false,
      field: 'jerseyNumber',
      error: `Number #${num} is already reserved by ${existing.fullName}. Please pick an available number.`,
    };
  }

  return { valid: true };
}

export function reserveJerseyNumber(
  reservations: ReservationMap,
  payload: {
    fullName: string;
    jerseyName: string;
    jerseyNumber: number | null;
    size: SizeCode;
    finish?: PrintFinish;
    email?: string;
    phone?: string;
    pickupMethod?: PickupMethod;
    notes?: string;
    requireContact?: boolean;
  },
):
  | { ok: true; reservations: ReservationMap; reservation: JerseyReservation }
  | {
      ok: false;
      error: string;
      field?: 'fullName' | 'jerseyName' | 'jerseyNumber' | 'email' | 'phone';
    } {
  const check = validateReservationInput({
    fullName: payload.fullName,
    jerseyName: payload.jerseyName,
    jerseyNumber: payload.jerseyNumber,
    reservations,
    email: payload.email,
    phone: payload.phone,
    requireContact: payload.requireContact,
  });

  if (!check.valid || payload.jerseyNumber === null) {
    return { ok: false, error: check.error ?? 'Invalid reservation.', field: check.field };
  }

  const num = clampJerseyNumber(payload.jerseyNumber);
  const nowIso = new Date().toISOString();
  const reservation: JerseyReservation = {
    orderCode: formatOrderCode(num),
    number: num,
    fullName: payload.fullName.trim().slice(0, 80),
    jerseyName: sanitizePlayerName(payload.jerseyName).trim(),
    size: payload.size,
    finish: payload.finish ?? 'gold',
    email: (payload.email ?? '').trim().slice(0, 120),
    phone: (payload.phone ?? '').trim().slice(0, 32),
    pickupMethod: payload.pickupMethod === 'Courier Delivery' ? 'Courier Delivery' : 'Club Pickup',
    notes: (payload.notes ?? '').trim().slice(0, 240),
    status: 'Confirmed',
    reservedAt: nowIso.slice(0, 10),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    reservation,
    reservations: {
      ...reservations,
      [num]: toPublicSlot(reservation),
    },
  };
}

export function pickRandomAvailableNumber(
  reservations: ReservationMap,
  excludeNumber?: number | null,
  rng: () => number = Math.random,
): number | null {
  const available: number[] = [];
  for (let i = 1; i <= TOTAL_JERSEY_NUMBERS; i++) {
    if (!reservations[i]) {
      available.push(i);
    }
  }
  if (available.length === 0) return null;

  const filtered =
    excludeNumber != null && available.length > 1
      ? available.filter((n) => n !== excludeNumber)
      : available;

  const index = Math.floor(rng() * filtered.length);
  return filtered[index] ?? available[0];
}

export interface AdminOrderSummary {
  totalOrders: number;
  bySize: Record<SizeCode, number>;
  byFinish: Record<PrintFinish, number>;
  byStatus: Record<OrderStatus, number>;
  byPickup: Record<PickupMethod, number>;
}

export function computeAdminOrderSummary(orders: JerseyReservation[]): AdminOrderSummary {
  const bySize: Record<SizeCode, number> = {
    XS: 0,
    S: 0,
    M: 0,
    L: 0,
    XL: 0,
    XXL: 0,
    XXXL: 0,
  };
  const byFinish: Record<PrintFinish, number> = { gold: 0, matte: 0 };
  const byStatus: Record<OrderStatus, number> = {
    Confirmed: 0,
    'In Production': 0,
    'Ready for Pickup': 0,
    Delivered: 0,
  };
  const byPickup: Record<PickupMethod, number> = {
    'Club Pickup': 0,
    'Courier Delivery': 0,
  };

  for (const order of orders) {
    if (order.size in bySize) bySize[order.size] += 1;
    if (order.finish in byFinish) byFinish[order.finish] += 1;
    if (order.status in byStatus) byStatus[order.status] += 1;
    if (order.pickupMethod in byPickup) byPickup[order.pickupMethod] += 1;
  }

  return {
    totalOrders: orders.length,
    bySize,
    byFinish,
    byStatus,
    byPickup,
  };
}

export function filterAdminOrders(
  orders: JerseyReservation[],
  filters: {
    query?: string;
    size?: SizeCode | 'ALL';
    status?: OrderStatus | 'ALL';
    finish?: PrintFinish | 'ALL';
  },
): JerseyReservation[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  return orders.filter((order) => {
    if (filters.size && filters.size !== 'ALL' && order.size !== filters.size) {
      return false;
    }
    if (filters.status && filters.status !== 'ALL' && order.status !== filters.status) {
      return false;
    }
    if (filters.finish && filters.finish !== 'ALL' && order.finish !== filters.finish) {
      return false;
    }
    if (q.length > 0) {
      const hay = [
        order.orderCode,
        String(order.number),
        `#${order.number}`,
        order.fullName,
        order.jerseyName,
        order.email,
        order.phone,
        order.notes,
        order.pickupMethod,
        SIZE_SPECS[order.size]?.label ?? order.size,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
