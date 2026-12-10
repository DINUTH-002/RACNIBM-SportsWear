import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Check, FileDown, RotateCcw, Shuffle } from 'lucide-react';
import {
  SizeCode,
  UnitSystem,
  clampJerseyNumber,
  formatBadgeNumber,
  sanitizePlayerName,
} from '../utils/sizing';
import {
  JerseyReservation,
  ReservationMap,
  TOTAL_JERSEY_NUMBERS,
  getReservationStats,
  pickRandomAvailableNumber,
  validateReservationInput,
} from '../utils/reservation';
import { downloadSingleOrderPdf } from '../utils/pdfExport';
import { RollingNumber } from './RollingNumber';

interface Stage2ReservationSectionProps {
  size: SizeCode;
  unit: UnitSystem;
  playerName: string;
  jerseyNumber: number;
  fullName: string;
  email: string;
  phone: string;
  reservations: ReservationMap;
  lastReservation: JerseyReservation | null;
  onFullNameChange: (val: string) => void;
  onPlayerNameChange: (val: string) => void;
  onNumberChange: (num: number) => void;
  onEmailChange: (val: string) => void;
  onPhoneChange: (val: string) => void;
  onReserve: () => Promise<{ ok: boolean; error?: string }>;
  onResetReservations: () => Promise<void> | void;
}

const ALL_NUMBERS = Array.from({ length: TOTAL_JERSEY_NUMBERS }, (_, i) => i + 1);

export function Stage2ReservationSection({
  size,
  unit,
  playerName,
  jerseyNumber,
  fullName,
  email,
  phone,
  reservations,
  lastReservation,
  onFullNameChange,
  onPlayerNameChange,
  onNumberChange,
  onEmailChange,
  onPhoneChange,
  onReserve,
  onResetReservations,
}: Stage2ReservationSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [availableOnly, setAvailableOnly] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [shufflingNum, setShufflingNum] = useState<number | null>(null);
  const shuffleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shuffleTimerRef.current) {
        window.clearInterval(shuffleTimerRef.current);
      }
    };
  }, []);

  const stats = useMemo(() => getReservationStats(reservations), [reservations]);
  const selectedReservation = reservations[jerseyNumber];
  const isOwnReservation = Boolean(
    lastReservation && selectedReservation && lastReservation.number === jerseyNumber,
  );
  const isSelectedTaken = Boolean(selectedReservation) && !isOwnReservation;

  const liveConflictWarning = useMemo(() => {
    if (!selectedReservation || isOwnReservation) return null;
    return `Number #${formatBadgeNumber(jerseyNumber)} is already reserved by ${selectedReservation.fullName}. Pick an available number.`;
  }, [isOwnReservation, jerseyNumber, selectedReservation]);

  const visibleNumbers = useMemo(() => {
    if (!availableOnly) return ALL_NUMBERS;
    return ALL_NUMBERS.filter((n) => !reservations[n]);
  }, [availableOnly, reservations]);

  const handlePickRandom = useCallback(() => {
    const finalPick = pickRandomAvailableNumber(reservations, jerseyNumber);
    if (finalPick === null) return;
    setFormError(null);

    if (prefersReducedMotion) {
      onNumberChange(finalPick);
      return;
    }

    if (shuffleTimerRef.current) {
      window.clearInterval(shuffleTimerRef.current);
    }

    let step = 0;
    const totalSteps = 6;
    shuffleTimerRef.current = window.setInterval(() => {
      step += 1;
      if (step < totalSteps) {
        const temp = pickRandomAvailableNumber(reservations);
        setShufflingNum(temp);
      } else {
        if (shuffleTimerRef.current) {
          window.clearInterval(shuffleTimerRef.current);
          shuffleTimerRef.current = null;
        }
        setShufflingNum(null);
        onNumberChange(finalPick);
      }
    }, 55);
  }, [jerseyNumber, onNumberChange, prefersReducedMotion, reservations]);

  const handleFormSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const check = validateReservationInput({
        fullName,
        jerseyName: playerName,
        jerseyNumber,
        reservations,
        email,
        phone,
        requireContact: true,
      });
      if (!check.valid) {
        setFormError(check.error ?? 'Please check your reservation details.');
        return;
      }
      setSubmitting(true);
      try {
        const result = await onReserve();
        if (!result.ok) {
          setFormError(result.error ?? 'Unable to reserve this number.');
          return;
        }
        setFormError(null);
      } finally {
        setSubmitting(false);
      }
    },
    [email, fullName, jerseyNumber, onReserve, phone, playerName, reservations],
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Stage 2 Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pt-4 border-t border-blue-400/15">
        <div>
          <span className="font-mono text-[11px] tracking-[0.16em] text-blue-400 uppercase block mb-1.5">
            Stage 02 · Single-Owner Number Registry
          </span>
          <h2
            className="font-display font-bold tracking-tight text-white leading-[1.05]"
            style={{
              fontSize: 'clamp(1.9rem, 3.2vw, 2.65rem)',
              textWrap: 'balance',
            }}
          >
            Claim Your Jersey Number.
          </h2>
        </div>

        <div className="inline-flex items-center gap-2 rounded-lg border border-blue-400/25 bg-[#061229]/80 px-3 py-1.5 font-mono text-[11px] tracking-[0.12em] text-blue-200 uppercase whitespace-nowrap shrink-0">
          <span>SINGLE-OWNER EDITION · 001–100</span>
        </div>
      </div>

      {/* Stage 2 Two-Card Right Grid: Number Grid First on Mobile (order-1 xl:order-2), Your Details Below on Mobile (order-2 xl:order-1) */}
      <div className="grid grid-cols-1 xl:grid-cols-[310px_minmax(0,1fr)] gap-5 items-start">
        {/* FORM CARD + HOW IT WORKS */}
        <div className="order-2 xl:order-1 flex flex-col gap-5">
          {/* FORM CARD */}
          <form
            onSubmit={handleFormSubmit}
            noValidate
            aria-label="Jersey reservation details"
            className="rounded-2xl border border-blue-400/20 bg-[#060f23]/85 backdrop-blur-md p-5 flex flex-col gap-4"
          >
            <div>
              <h3 className="text-base font-semibold text-white">Your details</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Fill in your name, then pick a number.
              </p>
            </div>

            {/* Full Name */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="full-name-input"
                className="font-mono text-[11px] tracking-[0.08em] text-slate-300 uppercase"
              >
                Full name
              </label>
              <input
                id="full-name-input"
                type="text"
                value={fullName}
                onChange={(e) => {
                  onFullNameChange(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g. Alex Morgan"
                className="w-full rounded-xl border border-blue-400/25 bg-[#040b1a] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            {/* Name to feature on jersey */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="jersey-name-input"
                  className="font-mono text-[11px] tracking-[0.08em] text-slate-300 uppercase"
                >
                  Name to feature on jersey
                </label>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {playerName.length}/14
                </span>
              </div>
              <input
                id="jersey-name-input"
                type="text"
                maxLength={14}
                value={playerName}
                onChange={(e) => {
                  onPlayerNameChange(sanitizePlayerName(e.target.value));
                  setFormError(null);
                }}
                placeholder="Up to 14 characters, e.g. ABEY"
                className="w-full rounded-xl border border-blue-400/25 bg-[#040b1a] px-3.5 py-2.5 font-display text-base font-bold tracking-[0.12em] uppercase text-white placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:tracking-normal placeholder:normal-case placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            {/* Jersey Number (1-100) */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="stage2-number-input"
                className="font-mono text-[11px] tracking-[0.08em] text-slate-300 uppercase"
              >
                Jersey number (1-100)
              </label>
              <input
                id="stage2-number-input"
                type="number"
                min={1}
                max={100}
                value={jerseyNumber}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '') return;
                  onNumberChange(clampJerseyNumber(val));
                  setFormError(null);
                }}
                placeholder="Type a number or tap one in the grid"
                className={`w-full rounded-xl border bg-[#040b1a] px-3.5 py-2.5 font-mono text-base font-semibold text-white tabular-nums focus:outline-none focus:ring-2 ${
                  isSelectedTaken
                    ? 'border-amber-400/70 focus:border-amber-400 focus:ring-amber-500/30'
                    : 'border-blue-400/25 focus:border-blue-400 focus:ring-blue-500/30'
                }`}
              />
              <span className="text-[11px] text-slate-400">
                Type a number or tap one in the grid
              </span>
            </div>

            {/* Email & Phone */}
            <div className="grid grid-cols-1 gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="order-email-input"
                  className="font-mono text-[11px] tracking-[0.08em] text-slate-300 uppercase"
                >
                  Email address
                </label>
                <input
                  id="order-email-input"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    onEmailChange(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="e.g. alex@racnibm.lk"
                  className="w-full rounded-xl border border-blue-400/25 bg-[#040b1a] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="order-phone-input"
                  className="font-mono text-[11px] tracking-[0.08em] text-slate-300 uppercase"
                >
                  Phone / WhatsApp
                </label>
                <input
                  id="order-phone-input"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    onPhoneChange(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="e.g. +94 77 123 4567"
                  className="w-full rounded-xl border border-blue-400/25 bg-[#040b1a] px-3.5 py-2 font-mono text-sm text-white placeholder:font-sans placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            </div>

            {/* Validation / Reserved Number Warning */}
            <AnimatePresence>
              {(liveConflictWarning || formError) && (
                <motion.div
                  role="alert"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-950/45 px-3 py-2.5 text-xs text-amber-200"
                >
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{liveConflictWarning || formError}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Primary Reserve CTA */}
            <motion.button
              type="submit"
              disabled={submitting}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              className="w-full rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] disabled:opacity-60 px-4 py-3 text-sm font-semibold text-white shadow-[0_12px_30px_-8px_rgba(37,99,235,0.65)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
            >
              {submitting ? 'Locking Jersey Number...' : 'Reserve My Jersey'}
            </motion.button>

            {/* Reservation Success Banner */}
            <AnimatePresence>
              {lastReservation && (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  data-testid="reservation-confirmed-banner"
                  className="rounded-xl border border-blue-400/35 bg-blue-950/55 px-3.5 py-3 flex flex-col gap-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-500/25 text-blue-300 border border-blue-400/40 shrink-0 mt-0.5">
                      <Check className="w-3 h-3" />
                    </span>
                    <div className="text-xs leading-relaxed">
                      <p className="font-semibold text-white">
                        {lastReservation.orderCode} · #{formatBadgeNumber(lastReservation.number)}{' '}
                        Reserved
                      </p>
                      <p className="font-mono text-[11px] text-blue-200/85">
                        {lastReservation.fullName} · {lastReservation.jerseyName} · Size{' '}
                        {lastReservation.size}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadSingleOrderPdf(lastReservation, unit)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-400/35 bg-[#040b1a]/80 hover:bg-blue-900/50 px-3 py-1.5 font-mono text-[11px] text-blue-100 transition-colors"
                  >
                    <FileDown className="w-3.5 h-3.5 text-blue-300" />
                    <span>Download Order Receipt (PDF)</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Reset Demo Reservations helper */}
            <div className="pt-2.5 border-t border-blue-400/15 flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-slate-500 uppercase whitespace-nowrap">
                1/1 Lock
              </span>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  onResetReservations();
                }}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400 hover:text-blue-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded px-1 py-0.5"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Demo Reservations</span>
              </button>
            </div>
          </form>
        </div>

        {/* MAIN NUMBER SELECTION CARD — STATS + 1-100 NUMBER GRID (Top on Mobile, Right on xl+) */}
        <div
          data-testid="number-selection-box"
          className="order-1 xl:order-2 rounded-2xl border border-blue-400/20 bg-[#060f23]/85 backdrop-blur-md p-4 sm:p-5 flex flex-col gap-4"
        >
          {/* Two Top Metric Cards Side-by-Side */}
          <div className="grid grid-cols-2 gap-3">
            <div
              data-testid="stat-available"
              className="rounded-xl border border-blue-400/20 bg-[#040b1a]/80 p-3.5"
            >
              <div className="font-display text-3xl font-extrabold text-white tabular-nums leading-none">
                <RollingNumber value={stats.availableCount} decimals={0} />
              </div>
              <span className="mt-1.5 block font-mono text-[11px] tracking-[0.08em] text-blue-300 uppercase">
                Available
              </span>
            </div>

            <div
              data-testid="stat-reserved"
              className="rounded-xl border border-blue-400/15 bg-[#040b1a]/80 p-3.5"
            >
              <div className="font-display text-3xl font-extrabold text-slate-200 tabular-nums leading-none">
                <RollingNumber value={stats.reservedCount} decimals={0} />
              </div>
              <span className="mt-1.5 block font-mono text-[11px] tracking-[0.08em] text-slate-400 uppercase">
                Reserved
              </span>
            </div>
          </div>

          {/* Slim Animated Progress Bar */}
          <div>
            <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 mb-1.5">
              <span>SQUAD ALLOCATION</span>
              <span className="text-blue-300 tabular-nums">
                {stats.reservedCount} / {stats.total} Claimed ({stats.reservedRatioPct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#040b1a] border border-blue-400/20 overflow-hidden">
              <motion.div
                animate={{ width: `${stats.reservedRatioPct}%` }}
                transition={{ type: 'spring', stiffness: 200, damping: 26 }}
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-sky-400"
              />
            </div>
          </div>

          {/* Legend Row */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 pb-3 border-b border-blue-400/15">
            <div className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded border border-blue-400/30 bg-[#040b1a]" />
              <span>Available</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded border border-blue-300 bg-[#2563eb]" />
              <span>Selected</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded border border-slate-600/50 hatched-reserved" />
              <span>Reserved</span>
            </div>
          </div>

          {/* Choose Your Number Header + Pick Random & Available Only */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Choose your number</h3>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePickRandom}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-400/25 bg-[#040b1a] hover:border-blue-400/55 hover:text-white px-3 py-1.5 text-xs font-medium text-blue-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <Shuffle className="w-3.5 h-3.5 text-blue-400" />
                <span>Pick random</span>
              </button>

              <button
                type="button"
                aria-pressed={availableOnly}
                onClick={() => setAvailableOnly((prev) => !prev)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                  availableOnly
                    ? 'border-blue-400 bg-blue-600 text-white shadow-[0_0_14px_rgba(37,99,235,0.45)]'
                    : 'border-blue-400/20 bg-[#040b1a] text-slate-300 hover:border-blue-400/45 hover:text-white'
                }`}
              >
                Available only
              </button>
            </div>
          </div>

          {/* 1-100 Number Grid */}
          <div
            role="grid"
            aria-label="Jersey numbers 1 to 100"
            data-testid="number-grid"
            className="grid grid-cols-5 sm:grid-cols-10 gap-1.5"
          >
            {visibleNumbers.map((num) => {
              const reservation = reservations[num];
              const reserved = Boolean(reservation);
              const isSelected = jerseyNumber === num && !reserved;
              const isShuffling = shufflingNum === num;

              return (
                <motion.button
                  key={num}
                  type="button"
                  disabled={reserved}
                  aria-disabled={reserved ? 'true' : undefined}
                  aria-pressed={isSelected}
                  aria-label={
                    reserved
                      ? `Number ${num}, reserved by ${reservation.fullName}`
                      : `Select jersey number ${num}`
                  }
                  title={
                    reserved
                      ? `#${num} reserved by ${reservation.fullName} (${reservation.jerseyName})`
                      : `Number #${num} available`
                  }
                  whileTap={reserved || prefersReducedMotion ? undefined : { scale: 0.94 }}
                  onClick={() => {
                    if (reserved) return;
                    onNumberChange(num);
                    setFormError(null);
                  }}
                  className={`relative flex h-10 sm:h-10 items-center justify-center rounded-lg border font-mono text-xs font-medium tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                    reserved
                      ? 'hatched-reserved border-slate-700/60 text-slate-500/75 cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#2563eb] border-blue-300 text-white font-semibold shadow-[0_0_18px_rgba(37,99,235,0.6)]'
                        : isShuffling
                          ? 'bg-blue-500/40 border-blue-300 text-white scale-105'
                          : 'bg-[#040b1a]/85 border-blue-400/20 text-slate-100 hover:border-blue-400/70 hover:bg-blue-950/60 hover:shadow-[0_0_12px_rgba(59,130,246,0.28)]'
                  }`}
                >
                  <span className={reserved ? 'line-through decoration-slate-600/70' : undefined}>
                    {num}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
