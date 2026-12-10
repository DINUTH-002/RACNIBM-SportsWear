import fs from 'node:fs';
import path from 'node:path';
import type {
  OrderStatus,
  PickupMethod,
  PrintFinish,
  ServerOrderRecord,
  ServerPublicSlot,
  SizeCode,
} from './types.ts';
import { SERVER_SIZE_SPECS } from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

const SEED_ORDERS: ServerOrderRecord[] = [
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

const VALID_SIZES = new Set<SizeCode>(['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']);
const VALID_FINISHES = new Set<PrintFinish>(['gold', 'matte']);
const VALID_PICKUPS = new Set<PickupMethod>(['Club Pickup', 'Courier Delivery']);
const VALID_STATUSES = new Set<OrderStatus>([
  'Confirmed',
  'In Production',
  'Ready for Pickup',
  'Delivered',
]);

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();
  if (!url || !key) return null;
  if (!url.startsWith('https://')) return null;
  if (key.startsWith('sb_publishable_')) return null;
  return { url, key };
}

interface SupabaseOrderRow {
  order_code: string;
  jersey_number: number;
  full_name: string;
  jersey_name: string;
  size: SizeCode;
  finish: PrintFinish;
  email: string;
  phone: string;
  pickup_method: PickupMethod;
  notes: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
}

function rowToOrder(row: SupabaseOrderRow): ServerOrderRecord {
  const created = row.created_at || new Date().toISOString();
  return {
    orderCode: row.order_code,
    number: row.jersey_number,
    fullName: row.full_name,
    jerseyName: row.jersey_name,
    size: row.size,
    finish: row.finish,
    email: row.email ?? '',
    phone: row.phone ?? '',
    pickupMethod: row.pickup_method ?? 'Club Pickup',
    notes: row.notes ?? '',
    status: row.status ?? 'Confirmed',
    reservedAt: created.slice(0, 10),
    createdAt: created,
    updatedAt: row.updated_at || created,
  };
}

function orderToSupabaseRow(order: ServerOrderRecord) {
  const dims = SERVER_SIZE_SPECS[order.size];
  return {
    order_code: order.orderCode,
    jersey_number: order.number,
    full_name: order.fullName,
    jersey_name: order.jerseyName,
    size: order.size,
    finish: order.finish,
    chest_in: dims.chestIn,
    length_in: dims.lengthIn,
    shoulder_in: dims.shoulderIn,
    sleeve_in: dims.sleeveIn,
    email: order.email,
    phone: order.phone,
    pickup_method: order.pickupMethod,
    notes: order.notes,
    status: order.status,
    created_at: order.createdAt,
    updated_at: order.updatedAt,
  };
}

function readLocalOrders(): ServerOrderRecord[] {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(ORDERS_FILE)) {
    writeLocalOrders(SEED_ORDERS);
    return [...SEED_ORDERS];
  }
  try {
    const raw = fs.readFileSync(ORDERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      writeLocalOrders(SEED_ORDERS);
      return [...SEED_ORDERS];
    }
    return parsed as ServerOrderRecord[];
  } catch {
    return [...SEED_ORDERS];
  }
}

function writeLocalOrders(orders: ServerOrderRecord[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const sorted = [...orders].sort((a, b) => a.number - b.number);
  const tmpFile = `${ORDERS_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(sorted, null, 2), 'utf8');
  fs.renameSync(tmpFile, ORDERS_FILE);
}

export function toPublicSlot(order: ServerOrderRecord): ServerPublicSlot {
  return {
    number: order.number,
    fullName: order.fullName,
    jerseyName: order.jerseyName,
    size: order.size,
    finish: order.finish,
    reservedAt: order.reservedAt,
  };
}

async function supabaseFetch(
  cfg: { url: string; key: string },
  pathAndQuery: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('apikey', cfg.key);
  if (!cfg.key.startsWith('sb_')) {
    headers.set('Authorization', `Bearer ${cfg.key}`);
  }
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(`${cfg.url}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers,
  });
}

export async function listAllOrders(): Promise<ServerOrderRecord[]> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return readLocalOrders().sort((a, b) => a.number - b.number);
  }

  const res = await supabaseFetch(
    cfg,
    'jersey_orders?select=*&order=jersey_number.asc',
  );
  if (!res.ok) {
    throw new Error(`Supabase read failed (${res.status})`);
  }
  const rows = (await res.json()) as SupabaseOrderRow[];
  return rows.map(rowToOrder);
}

export interface CreateOrderPayload {
  fullName: unknown;
  jerseyName: unknown;
  jerseyNumber: unknown;
  size: unknown;
  finish?: unknown;
  email?: unknown;
  phone?: unknown;
  pickupMethod?: unknown;
  notes?: unknown;
}

export async function createOrderRecord(
  payload: CreateOrderPayload,
): Promise<
  | { ok: true; order: ServerOrderRecord }
  | { ok: false; status: number; error: string }
> {
  const fullName =
    typeof payload.fullName === 'string' ? payload.fullName.trim().slice(0, 80) : '';
  if (fullName.length < 2) {
    return { ok: false, status: 400, error: 'Please enter your full name (2–80 characters).' };
  }

  const rawJerseyName =
    typeof payload.jerseyName === 'string' ? payload.jerseyName : '';
  const jerseyName = rawJerseyName
    .toUpperCase()
    .replace(/[^A-Z0-9 .\-']/g, '')
    .trim()
    .slice(0, 14);
  if (jerseyName.length < 1) {
    return {
      ok: false,
      status: 400,
      error: 'Enter the name to feature on your jersey (1–14 characters).',
    };
  }

  const numParsed =
    typeof payload.jerseyNumber === 'number'
      ? Math.trunc(payload.jerseyNumber)
      : Number.parseInt(String(payload.jerseyNumber ?? ''), 10);
  if (!Number.isInteger(numParsed) || numParsed < 1 || numParsed > 100) {
    return { ok: false, status: 400, error: 'Choose a jersey number between 1 and 100.' };
  }

  const size = String(payload.size ?? '') as SizeCode;
  if (!VALID_SIZES.has(size)) {
    return { ok: false, status: 400, error: 'Select a valid jersey size (XS–XXXL).' };
  }

  const finish = (VALID_FINISHES.has(payload.finish as PrintFinish)
    ? payload.finish
    : 'gold') as PrintFinish;

  const email = typeof payload.email === 'string' ? payload.email.trim().slice(0, 120) : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 400, error: 'Please enter a valid email address.' };
  }

  const phone = typeof payload.phone === 'string' ? payload.phone.trim().slice(0, 32) : '';
  const phoneDigits = phone.replace(/\D/g, '').length;
  if (phoneDigits < 7 || phoneDigits > 15) {
    return { ok: false, status: 400, error: 'Please enter a valid phone or WhatsApp number.' };
  }

  const pickupMethod = (VALID_PICKUPS.has(payload.pickupMethod as PickupMethod)
    ? payload.pickupMethod
    : 'Club Pickup') as PickupMethod;

  const notes = typeof payload.notes === 'string' ? payload.notes.trim().slice(0, 240) : '';
  const nowIso = new Date().toISOString();

  const order: ServerOrderRecord = {
    orderCode: `RAC-2026-${String(numParsed).padStart(3, '0')}`,
    number: numParsed,
    fullName,
    jerseyName,
    size,
    finish,
    email,
    phone,
    pickupMethod,
    notes,
    status: 'Confirmed',
    reservedAt: nowIso.slice(0, 10),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const cfg = getSupabaseConfig();
  if (!cfg) {
    const existing = readLocalOrders();
    const conflict = existing.find((item) => item.number === numParsed);
    if (conflict) {
      return {
        ok: false,
        status: 409,
        error: `Number #${numParsed} is already reserved by ${conflict.fullName}.`,
      };
    }
    writeLocalOrders([...existing, order]);
    return { ok: true, order };
  }

  const res = await supabaseFetch(cfg, 'jersey_orders', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(orderToSupabaseRow(order)),
  });

  if (res.status === 409) {
    return {
      ok: false,
      status: 409,
      error: `Number #${numParsed} is already reserved. Pick an available number.`,
    };
  }
  if (!res.ok) {
    throw new Error(`Supabase insert failed (${res.status})`);
  }

  const rows = (await res.json()) as SupabaseOrderRow[];
  return { ok: true, order: rows[0] ? rowToOrder(rows[0]) : order };
}

export async function updateOrderRecord(
  jerseyNumber: number,
  patch: { status?: unknown; notes?: unknown; pickupMethod?: unknown },
): Promise<
  | { ok: true; order: ServerOrderRecord }
  | { ok: false; status: number; error: string }
> {
  if (!Number.isInteger(jerseyNumber) || jerseyNumber < 1 || jerseyNumber > 100) {
    return { ok: false, status: 400, error: 'Invalid jersey number.' };
  }

  const updates: Partial<Pick<ServerOrderRecord, 'status' | 'notes' | 'pickupMethod' | 'updatedAt'>> =
    {
      updatedAt: new Date().toISOString(),
    };

  if (patch.status !== undefined) {
    if (!VALID_STATUSES.has(patch.status as OrderStatus)) {
      return { ok: false, status: 400, error: 'Invalid order status.' };
    }
    updates.status = patch.status as OrderStatus;
  }

  if (patch.notes !== undefined) {
    if (typeof patch.notes !== 'string') {
      return { ok: false, status: 400, error: 'Notes must be text.' };
    }
    updates.notes = patch.notes.trim().slice(0, 240);
  }

  if (patch.pickupMethod !== undefined) {
    if (!VALID_PICKUPS.has(patch.pickupMethod as PickupMethod)) {
      return { ok: false, status: 400, error: 'Invalid pickup method.' };
    }
    updates.pickupMethod = patch.pickupMethod as PickupMethod;
  }

  const cfg = getSupabaseConfig();
  if (!cfg) {
    const orders = readLocalOrders();
    const idx = orders.findIndex((o) => o.number === jerseyNumber);
    if (idx === -1) {
      return { ok: false, status: 404, error: `Order #${jerseyNumber} not found.` };
    }
    const updated: ServerOrderRecord = {
      ...orders[idx],
      ...updates,
    };
    orders[idx] = updated;
    writeLocalOrders(orders);
    return { ok: true, order: updated };
  }

  const supaPatch: Record<string, string> = {
    updated_at: updates.updatedAt ?? new Date().toISOString(),
  };
  if (updates.status) supaPatch.status = updates.status;
  if (updates.notes !== undefined) supaPatch.notes = updates.notes;
  if (updates.pickupMethod) supaPatch.pickup_method = updates.pickupMethod;

  const res = await supabaseFetch(
    cfg,
    `jersey_orders?jersey_number=eq.${encodeURIComponent(String(jerseyNumber))}`,
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(supaPatch),
    },
  );
  if (!res.ok) {
    throw new Error(`Supabase update failed (${res.status})`);
  }
  const rows = (await res.json()) as SupabaseOrderRow[];
  if (!rows[0]) {
    return { ok: false, status: 404, error: `Order #${jerseyNumber} not found.` };
  }
  return { ok: true, order: rowToOrder(rows[0]) };
}

export async function deleteOrderRecord(
  jerseyNumber: number,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!Number.isInteger(jerseyNumber) || jerseyNumber < 1 || jerseyNumber > 100) {
    return { ok: false, status: 400, error: 'Invalid jersey number.' };
  }

  const cfg = getSupabaseConfig();
  if (!cfg) {
    const orders = readLocalOrders();
    const next = orders.filter((o) => o.number !== jerseyNumber);
    if (next.length === orders.length) {
      return { ok: false, status: 404, error: `Order #${jerseyNumber} not found.` };
    }
    writeLocalOrders(next);
    return { ok: true };
  }

  const res = await supabaseFetch(
    cfg,
    `jersey_orders?jersey_number=eq.${encodeURIComponent(String(jerseyNumber))}`,
    {
      method: 'DELETE',
      headers: { Prefer: 'return=representation' },
    },
  );
  if (!res.ok) {
    throw new Error(`Supabase delete failed (${res.status})`);
  }
  const rows = (await res.json()) as SupabaseOrderRow[];
  if (!rows.length) {
    return { ok: false, status: 404, error: `Order #${jerseyNumber} not found.` };
  }
  return { ok: true };
}

export async function resetDemoOrders(): Promise<ServerOrderRecord[]> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    writeLocalOrders(SEED_ORDERS);
    return [...SEED_ORDERS];
  }

  // Only add missing seed rows when connected to Supabase so real club orders are never wiped accidentally
  const res = await supabaseFetch(
    cfg,
    'jersey_orders?on_conflict=jersey_number',
    {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify(SEED_ORDERS.map(orderToSupabaseRow)),
    },
  );
  if (!res.ok) {
    throw new Error(`Supabase seed failed (${res.status})`);
  }
  return listAllOrders();
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseConfig());
}
