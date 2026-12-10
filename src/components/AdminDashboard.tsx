import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  Lock,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  JerseyReservation,
  ORDER_STATUS_ORDER,
  OrderStatus,
  computeAdminOrderSummary,
  filterAdminOrders,
} from '../utils/reservation';
import {
  SIZE_ORDER,
  SIZE_SPECS,
  SizeCode,
  UnitSystem,
  formatBadgeNumber,
  formatMeasureWithUnit,
} from '../utils/sizing';
import { downloadAllOrdersPdf, downloadSingleOrderPdf } from '../utils/pdfExport';

interface AdminDashboardProps {
  unit: UnitSystem;
  adminToken: string | null;
  adminEmail: string | null;
  onAuthenticated: (token: string, email: string) => void;
  onSignedOut: () => void;
  onBackToShowcase: () => void;
  onOrdersMutated: () => void;
}

interface AdminAuthStatusResponse {
  configured: boolean;
  defaultEmail: string;
  authenticated: boolean;
  adminEmail: string | null;
  storageMode: 'supabase' | 'local';
}

export function AdminDashboard({
  unit,
  adminToken,
  adminEmail,
  onAuthenticated,
  onSignedOut,
  onBackToShowcase,
  onOrdersMutated,
}: AdminDashboardProps) {
  const prefersReducedMotion = useReducedMotion();

  const [authStatus, setAuthStatus] = useState<AdminAuthStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Login / First-run setup form fields
  const [emailInput, setEmailInput] = useState('admin@racnibm.lk');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');

  // Orders & filtering state
  const [orders, setOrders] = useState<JerseyReservation[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sizeFilter, setSizeFilter] = useState<SizeCode | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');

  // Detail inspector & mutation state
  const [selectedOrder, setSelectedOrder] = useState<JerseyReservation | null>(null);
  const [drawerNotes, setDrawerNotes] = useState('');
  const [drawerStatus, setDrawerStatus] = useState<OrderStatus>('Confirmed');
  const [savingOrderNum, setSavingOrderNum] = useState<number | null>(null);
  const [confirmDeleteNum, setConfirmDeleteNum] = useState<number | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const loadAuthStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (adminToken) {
        headers.Authorization = `Bearer ${adminToken}`;
      }
      const res = await fetch('/api/admin/status', { headers });
      const data = (await res.json()) as AdminAuthStatusResponse;
      setAuthStatus(data);
      if (data.defaultEmail) {
        setEmailInput(data.defaultEmail);
      }
      if (adminToken && !data.authenticated) {
        onSignedOut();
      }
    } catch {
      setAuthError('Unable to reach authentication service.');
    } finally {
      setStatusLoading(false);
    }
  }, [adminToken, onSignedOut]);

  useEffect(() => {
    loadAuthStatus();
  }, [loadAuthStatus]);

  const fetchOrders = useCallback(async () => {
    if (!adminToken) return;
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        onSignedOut();
        return;
      }
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        setOrdersError(errData.error ?? 'Failed to load orders.');
        return;
      }
      const data = (await res.json()) as { orders: JerseyReservation[] };
      setOrders(data.orders);
      setSelectedOrder((prev) =>
        prev ? data.orders.find((o) => o.number === prev.number) ?? null : null,
      );
    } catch {
      setOrdersError('Network error loading orders.');
    } finally {
      setOrdersLoading(false);
    }
  }, [adminToken, onSignedOut]);

  useEffect(() => {
    if (adminToken) {
      fetchOrders();
    }
  }, [adminToken, fetchOrders]);

  useEffect(() => {
    if (selectedOrder) {
      setDrawerNotes(selectedOrder.notes);
      setDrawerStatus(selectedOrder.status);
      setConfirmDeleteNum(null);
    }
  }, [selectedOrder]);

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput.trim(),
          password: passwordInput,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        email?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error ?? 'Unable to create admin account.');
        await loadAuthStatus();
        return;
      }
      setPasswordInput('');
      setConfirmPasswordInput('');
      onAuthenticated(data.token, data.email ?? emailInput.trim());
    } catch {
      setAuthError('Network error during setup.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput.trim(),
          password: passwordInput,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        email?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error ?? 'Invalid email or password.');
        return;
      }
      setPasswordInput('');
      onAuthenticated(data.token, data.email ?? emailInput.trim());
    } catch {
      setAuthError('Network error signing in.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => undefined);
    }
    setOrders([]);
    setSelectedOrder(null);
    onSignedOut();
    await loadAuthStatus();
  };

  const handleUpdateOrder = async (
    orderNumber: number,
    patch: { status?: OrderStatus; notes?: string },
  ) => {
    if (!adminToken) return;
    setSavingOrderNum(orderNumber);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderNumber}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(patch),
      });
      if (res.status === 401) {
        onSignedOut();
        return;
      }
      const data = (await res.json()) as { order?: JerseyReservation; error?: string };
      if (!res.ok || !data.order) {
        setOrdersError(data.error ?? 'Unable to update order.');
        return;
      }
      setOrders((prev) =>
        prev.map((item) => (item.number === orderNumber ? data.order! : item)),
      );
      if (selectedOrder?.number === orderNumber) {
        setSelectedOrder(data.order);
      }
      setActionFeedback(`Updated ${data.order.orderCode}`);
    } catch {
      setOrdersError('Network error updating order.');
    } finally {
      setSavingOrderNum(null);
    }
  };

  const handleDeleteOrder = async (orderNumber: number) => {
    if (!adminToken) return;
    setSavingOrderNum(orderNumber);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderNumber}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        onSignedOut();
        return;
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setOrdersError(err.error ?? 'Unable to delete order.');
        return;
      }
      setOrders((prev) => prev.filter((item) => item.number !== orderNumber));
      if (selectedOrder?.number === orderNumber) {
        setSelectedOrder(null);
      }
      setConfirmDeleteNum(null);
      setActionFeedback(`Released jersey #${formatBadgeNumber(orderNumber)} back to squad pool.`);
      onOrdersMutated();
    } catch {
      setOrdersError('Network error releasing order.');
    } finally {
      setSavingOrderNum(null);
    }
  };

  const summary = useMemo(() => computeAdminOrderSummary(orders), [orders]);
  const filteredOrders = useMemo(
    () =>
      filterAdminOrders(orders, {
        query: searchQuery,
        size: sizeFilter,
        status: statusFilter,
      }),
    [orders, searchQuery, sizeFilter, statusFilter],
  );

  // Unauthenticated View: First-Run Setup or Sign In
  if (!adminToken) {
    const isConfigured = authStatus?.configured ?? true;

    return (
      <section
        aria-label="Admin Portal Authentication"
        data-testid="admin-auth-screen"
        className="w-full max-w-md mx-auto my-6 sm:my-10"
      >
        <div className="mb-4">
          <button
            type="button"
            onClick={onBackToShowcase}
            className="inline-flex items-center gap-1.5 font-mono text-xs text-blue-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Jersey Showcase</span>
          </button>
        </div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-blue-400/25 bg-[#060f23]/90 backdrop-blur-md p-6 shadow-[0_24px_60px_rgba(2,8,23,0.85)]"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/35 bg-blue-600/20 text-blue-300">
              {isConfigured ? <Lock className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div>
              <span className="font-mono text-[10px] tracking-[0.16em] text-blue-400 uppercase block">
                ROTARACT NIBM · ADMIN CONSOLE
              </span>
              <h1 className="font-display text-2xl font-bold text-white leading-tight">
                {statusLoading
                  ? 'Checking Admin Access...'
                  : isConfigured
                    ? 'Admin Sign In'
                    : 'Initialize Admin Access'}
              </h1>
            </div>
          </div>

          {!statusLoading && !isConfigured && (
            <div className="mb-4 rounded-xl border border-blue-400/25 bg-blue-950/45 px-3.5 py-2.5 text-xs text-blue-100 leading-relaxed">
              First-run setup: set the initial password for{' '}
              <span className="font-mono font-semibold text-white">
                {authStatus?.defaultEmail ?? 'admin@racnibm.lk'}
              </span>{' '}
              to lock and unlock your Orders Dashboard.
            </div>
          )}

          {statusLoading ? (
            <div className="py-8 text-center font-mono text-xs text-slate-400">
              Verifying server session...
            </div>
          ) : isConfigured ? (
            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-email-input"
                  className="font-mono text-[11px] tracking-[0.08em] text-slate-300 uppercase"
                >
                  Admin Email
                </label>
                <input
                  id="admin-email-input"
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    setAuthError(null);
                  }}
                  placeholder="admin@racnibm.lk"
                  className="w-full rounded-xl border border-blue-400/25 bg-[#040b1a] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-password-input"
                  className="font-mono text-[11px] tracking-[0.08em] text-slate-300 uppercase"
                >
                  Password
                </label>
                <input
                  id="admin-password-input"
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setAuthError(null);
                  }}
                  placeholder="Enter admin password"
                  className="w-full rounded-xl border border-blue-400/25 bg-[#040b1a] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-400/40 bg-amber-950/45 px-3 py-2 text-xs text-amber-200"
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 px-4 py-3 text-sm font-semibold text-white shadow-[0_12px_30px_-8px_rgba(37,99,235,0.65)] transition-colors"
              >
                {authSubmitting ? 'Signing In...' : 'Sign In to Admin Panel'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleBootstrapSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-setup-email"
                  className="font-mono text-[11px] tracking-[0.08em] text-slate-300 uppercase"
                >
                  Admin Email
                </label>
                <input
                  id="admin-setup-email"
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    setAuthError(null);
                  }}
                  className="w-full rounded-xl border border-blue-400/25 bg-[#040b1a] px-3.5 py-2.5 text-sm text-white focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-setup-password"
                  className="font-mono text-[11px] tracking-[0.08em] text-slate-300 uppercase"
                >
                  Set Admin Password
                </label>
                <input
                  id="admin-setup-password"
                  type="password"
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setAuthError(null);
                  }}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-blue-400/25 bg-[#040b1a] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-setup-confirm"
                  className="font-mono text-[11px] tracking-[0.08em] text-slate-300 uppercase"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-setup-confirm"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPasswordInput}
                  onChange={(e) => {
                    setConfirmPasswordInput(e.target.value);
                    setAuthError(null);
                  }}
                  placeholder="Re-enter password"
                  className="w-full rounded-xl border border-blue-400/25 bg-[#040b1a] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-400/40 bg-amber-950/45 px-3 py-2 text-xs text-amber-200"
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 px-4 py-3 text-sm font-semibold text-white shadow-[0_12px_30px_-8px_rgba(37,99,235,0.65)] transition-colors"
              >
                {authSubmitting ? 'Saving...' : 'Claim Admin & Open Orders'}
              </button>
            </form>
          )}
        </motion.div>
      </section>
    );
  }

  // Authenticated Admin Orders Console
  return (
    <section
      aria-label="Admin Jersey Orders Dashboard"
      data-testid="admin-dashboard"
      className="flex flex-col gap-5"
    >
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-400/20 bg-[#060f23]/90 backdrop-blur-md p-4 sm:p-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToShowcase}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-400/25 bg-[#040b1a] hover:border-blue-400/60 px-2.5 py-1 font-mono text-[11px] text-blue-200 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Showcase</span>
            </button>
            <span className="font-mono text-[10px] tracking-[0.14em] text-blue-400 uppercase">
              SIGNED IN AS {adminEmail ?? 'admin@racnibm.lk'}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Squad Orders &amp; Registry Console
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchOrders}
            disabled={ordersLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-400/25 bg-[#040b1a] hover:border-blue-400/55 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            data-testid="download-all-pdf"
            onClick={() => downloadAllOrdersPdf(filteredOrders, unit)}
            disabled={filteredOrders.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white shadow-[0_10px_28px_-8px_rgba(37,99,235,0.65)] transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Download Orders PDF ({filteredOrders.length})</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600/50 bg-[#040b1a] hover:border-amber-400/50 hover:text-amber-200 px-3 py-2 text-xs font-medium text-slate-300 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-blue-400/20 bg-[#060f23]/85 p-4">
          <span className="font-mono text-[10px] tracking-[0.12em] text-blue-300 uppercase block">
            TOTAL ORDERS
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              data-testid="admin-total-orders"
              className="font-display text-3xl font-extrabold text-white tabular-nums"
            >
              {summary.totalOrders}
            </span>
            <span className="font-mono text-xs text-slate-400">/ 100 Slots</span>
          </div>
        </div>

        <div className="rounded-xl border border-blue-400/20 bg-[#060f23]/85 p-4">
          <span className="font-mono text-[10px] tracking-[0.12em] text-blue-300 uppercase block">
            SIZE BREAKDOWN
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[11px] tabular-nums">
            {SIZE_ORDER.map((sz) => (
              <span
                key={sz}
                className="rounded border border-blue-400/20 bg-[#040b1a] px-2 py-0.5 text-slate-200"
              >
                {sz}: <strong className="text-white">{summary.bySize[sz]}</strong>
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-blue-400/20 bg-[#060f23]/85 p-4">
          <span className="font-mono text-[10px] tracking-[0.12em] text-blue-300 uppercase block">
            PRINT FINISH
          </span>
          <div className="mt-2 flex flex-col gap-1 font-mono text-xs text-slate-200 tabular-nums">
            <span>
              Gold Foil: <strong className="text-amber-300">{summary.byFinish.gold}</strong>
            </span>
            <span className="text-slate-300">
              Matte Print: <strong className="text-white">{summary.byFinish.matte}</strong>
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-blue-400/20 bg-[#060f23]/85 p-4">
          <span className="font-mono text-[10px] tracking-[0.12em] text-blue-300 uppercase block">
            PRODUCTION STATUS
          </span>
          <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-[11px] text-slate-300 tabular-nums">
            <span>Confirmed: {summary.byStatus.Confirmed}</span>
            <span>Prod: {summary.byStatus['In Production']}</span>
            <span>Ready: {summary.byStatus['Ready for Pickup']}</span>
            <span>Done: {summary.byStatus.Delivered}</span>
          </div>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="rounded-2xl border border-blue-400/20 bg-[#060f23]/85 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search orders"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search order ID, player name, nameplate, #, email, phone..."
            className="w-full rounded-xl border border-blue-400/25 bg-[#040b1a] pl-10 pr-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
            <span>SIZE</span>
            <select
              aria-label="Filter by size"
              value={sizeFilter}
              onChange={(e) => setSizeFilter(e.target.value as SizeCode | 'ALL')}
              className="rounded-lg border border-blue-400/25 bg-[#040b1a] px-2.5 py-1.5 text-xs text-white focus:border-blue-400 focus:outline-none"
            >
              <option value="ALL">All Sizes</option>
              {SIZE_ORDER.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
            <span>STATUS</span>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as OrderStatus | 'ALL')}
              className="rounded-lg border border-blue-400/25 bg-[#040b1a] px-2.5 py-1.5 text-xs text-white focus:border-blue-400 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              {ORDER_STATUS_ORDER.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {actionFeedback && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-400/35 bg-blue-950/45 px-4 py-2.5 text-xs text-blue-100">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-300" />
            <span>{actionFeedback}</span>
          </span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            aria-label="Dismiss notification"
            className="text-slate-300 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {ordersError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-400/40 bg-amber-950/45 px-4 py-2.5 text-xs text-amber-200"
        >
          {ordersError}
        </div>
      )}

      {/* Orders Table + Selected Order Inspector Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div className="rounded-2xl border border-blue-400/20 bg-[#060f23]/90 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-blue-400/15 bg-[#040b1a]/80 font-mono text-[10px] tracking-[0.1em] text-blue-300 uppercase">
                  <th className="px-4 py-3">Order &amp; #</th>
                  <th className="px-4 py-3">Member &amp; Contact</th>
                  <th className="px-4 py-3">Jersey Spec</th>
                  <th className="px-4 py-3">Notes &amp; Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-400/10 text-xs">
                {ordersLoading && orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center font-mono text-slate-400">
                      Loading squad orders...
                    </td>
                  </tr>
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center font-mono text-slate-400">
                      No matching orders found.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const spec = SIZE_SPECS[order.size];
                    const isSelected = selectedOrder?.number === order.number;
                    return (
                      <tr
                        key={order.number}
                        data-testid={`admin-order-row-${order.number}`}
                        className={`transition-colors ${
                          isSelected ? 'bg-blue-600/15' : 'hover:bg-blue-950/35'
                        }`}
                      >
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="font-mono font-semibold text-white">
                            #{formatBadgeNumber(order.number)}
                          </div>
                          <div className="font-mono text-[10px] text-blue-300/80">
                            {order.orderCode}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 min-w-[180px]">
                          <div className="font-semibold text-white">{order.fullName}</div>
                          <div className="mt-0.5 text-[11px] text-slate-400 truncate max-w-[210px]">
                            {order.email || 'No email'}
                          </div>
                          {order.phone && (
                            <div className="font-mono text-[10px] text-slate-400">
                              {order.phone}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display text-sm font-bold tracking-wider text-amber-200">
                              {order.jerseyName}
                            </span>
                            <span className="rounded border border-blue-400/25 bg-[#040b1a] px-1.5 py-0.5 font-mono text-[10px] text-blue-200">
                              {order.size}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                            W {formatMeasureWithUnit(spec.chestIn, unit)} × H{' '}
                            {formatMeasureWithUnit(spec.lengthIn, unit)} ·{' '}
                            {order.finish === 'gold' ? 'Gold Foil' : 'Matte'}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 min-w-[150px]">
                          <div className="text-slate-200 line-clamp-1 max-w-[190px]">
                            {order.notes || '—'}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                            {order.reservedAt}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <select
                            aria-label={`Order ${order.orderCode} status`}
                            value={order.status}
                            disabled={savingOrderNum === order.number}
                            onChange={(e) =>
                              handleUpdateOrder(order.number, {
                                status: e.target.value as OrderStatus,
                              })
                            }
                            className="rounded-lg border border-blue-400/25 bg-[#040b1a] px-2 py-1 font-mono text-[11px] text-slate-100 focus:border-blue-400 focus:outline-none"
                          >
                            {ORDER_STATUS_ORDER.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedOrder(order)}
                              title={`Inspect order ${order.orderCode}`}
                              aria-label={`Inspect order ${order.orderCode}`}
                              className="rounded-lg border border-blue-400/25 bg-[#040b1a] hover:border-blue-400 px-2 py-1.5 text-blue-200 hover:text-white transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadSingleOrderPdf(order, unit)}
                              title={`Download PDF for ${order.orderCode}`}
                              aria-label={`Download PDF for ${order.orderCode}`}
                              className="rounded-lg border border-blue-400/25 bg-[#040b1a] hover:border-blue-400 px-2 py-1.5 text-blue-200 hover:text-white transition-colors"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Full Order Detail Inspector Panel */}
        <aside
          aria-label="Selected Order Details"
          className="rounded-2xl border border-blue-400/20 bg-[#060f23]/90 p-5 flex flex-col gap-4"
        >
          {!selectedOrder ? (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <Eye className="w-6 h-6 text-blue-400/70" />
              <p className="text-sm font-medium text-white">Select an order to inspect</p>
              <p className="text-xs text-slate-400 max-w-[240px]">
                Click the eye icon on any row to view complete garment measurements, contact
                details, notes, and download its individual PDF sheet.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-blue-400/15">
                <div>
                  <span className="font-mono text-[10px] tracking-[0.14em] text-blue-400 uppercase block">
                    {selectedOrder.orderCode} · RESERVED {selectedOrder.reservedAt}
                  </span>
                  <h2 className="font-display text-2xl font-bold text-white leading-tight mt-0.5">
                    {selectedOrder.fullName}
                  </h2>
                </div>
                <span className="rounded-lg border border-amber-400/40 bg-amber-950/40 px-2.5 py-1 font-display text-lg font-extrabold text-amber-300">
                  #{formatBadgeNumber(selectedOrder.number)}
                </span>
              </div>

              {/* Garment Spec Summary */}
              <div className="rounded-xl border border-blue-400/20 bg-[#040b1a]/80 p-3.5 flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Back Nameplate</span>
                  <span className="font-display text-base font-bold tracking-wider text-amber-200">
                    {selectedOrder.jerseyName}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Size &amp; Fit</span>
                  <span className="font-mono text-white">
                    {selectedOrder.size} ({SIZE_SPECS[selectedOrder.size].label})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Chest Width (W)</span>
                  <span className="font-mono text-blue-200 tabular-nums">
                    {formatMeasureWithUnit(SIZE_SPECS[selectedOrder.size].chestIn, unit)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">T-Shirt Height (H)</span>
                  <span className="font-mono text-blue-200 tabular-nums">
                    {formatMeasureWithUnit(SIZE_SPECS[selectedOrder.size].lengthIn, unit)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Sleeve Drop</span>
                  <span className="font-mono text-blue-200 tabular-nums">
                    {formatMeasureWithUnit(SIZE_SPECS[selectedOrder.size].sleeveIn, unit)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Print Finish</span>
                  <span className="font-mono text-white">
                    {selectedOrder.finish === 'gold' ? 'Metallic Gold Foil' : 'Standard Matte'}
                  </span>
                </div>
              </div>

              {/* Customer Contact */}
              <div className="rounded-xl border border-blue-400/20 bg-[#040b1a]/80 p-3.5 flex flex-col gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-200">
                  <Mail className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span className="truncate">{selectedOrder.email || 'No email'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-200">
                  <Phone className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span className="font-mono">{selectedOrder.phone || 'No phone'}</span>
                </div>
              </div>

              {/* Editable Status & Notes */}
              <div className="flex flex-col gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] tracking-[0.1em] text-slate-300 uppercase">
                    Order Status
                  </span>
                  <select
                    value={drawerStatus}
                    onChange={(e) => setDrawerStatus(e.target.value as OrderStatus)}
                    className="rounded-xl border border-blue-400/25 bg-[#040b1a] px-3 py-2 text-xs text-white focus:border-blue-400 focus:outline-none"
                  >
                    {ORDER_STATUS_ORDER.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] tracking-[0.1em] text-slate-300 uppercase">
                    Admin Notes
                  </span>
                  <textarea
                    rows={3}
                    maxLength={240}
                    value={drawerNotes}
                    onChange={(e) => setDrawerNotes(e.target.value)}
                    className="rounded-xl border border-blue-400/25 bg-[#040b1a] px-3 py-2 text-xs text-white focus:border-blue-400 focus:outline-none resize-none"
                  />
                </label>

                <button
                  type="button"
                  disabled={savingOrderNum === selectedOrder.number}
                  onClick={() =>
                    handleUpdateOrder(selectedOrder.number, {
                      status: drawerStatus,
                      notes: drawerNotes,
                    })
                  }
                  className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
                >
                  Save Order Changes
                </button>
              </div>

              {/* Single Order PDF & Delete Controls */}
              <div className="pt-2 border-t border-blue-400/15 flex flex-col gap-2">
                <button
                  type="button"
                  data-testid="download-single-pdf"
                  onClick={() => downloadSingleOrderPdf(selectedOrder, unit)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-blue-400/35 bg-blue-950/50 hover:bg-blue-900/60 px-3.5 py-2 text-xs font-medium text-blue-100 transition-colors"
                >
                  <FileDown className="w-4 h-4 text-blue-300" />
                  <span>Download Order PDF ({selectedOrder.orderCode})</span>
                </button>

                {confirmDeleteNum === selectedOrder.number ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteOrder(selectedOrder.number)}
                      disabled={savingOrderNum === selectedOrder.number}
                      className="flex-1 rounded-xl bg-red-600 hover:bg-red-500 px-3 py-2 text-xs font-semibold text-white transition-colors"
                    >
                      Confirm Release #{selectedOrder.number}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteNum(null)}
                      className="rounded-xl border border-slate-600 px-3 py-2 text-xs text-slate-300 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteNum(selectedOrder.number)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-400/25 bg-red-950/20 hover:bg-red-950/45 px-3 py-2 text-xs font-medium text-red-200 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Cancel Order &amp; Release Number</span>
                  </button>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
