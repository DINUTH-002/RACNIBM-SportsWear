import { useCallback, useRef } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { ArrowDown, Check } from 'lucide-react';
import {
  HotspotId,
  SIZE_ORDER,
  SIZE_SPECS,
  SizeCode,
  UnitSystem,
  convertMeasure,
  formatMeasureWithUnit,
  getProportionPercent,
} from '../utils/sizing';
import { RollingNumber } from './RollingNumber';

interface Stage1SizingPanelProps {
  size: SizeCode;
  unit: UnitSystem;
  showUnitToggle: boolean;
  sizeConfirmed: boolean;
  activeHotspot: HotspotId | null;
  onSelectSize: (size: SizeCode) => void;
  onUnitChange: (unit: UnitSystem) => void;
  onHotspotChange: (hotspot: HotspotId | null) => void;
  onConfirmAndContinue: () => void;
  measurementRefs: React.MutableRefObject<Record<HotspotId, HTMLDivElement | null>>;
}

export function Stage1SizingPanel({
  size,
  unit,
  showUnitToggle,
  sizeConfirmed,
  activeHotspot,
  onSelectSize,
  onUnitChange,
  onHotspotChange,
  onConfirmAndContinue,
  measurementRefs,
}: Stage1SizingPanelProps) {
  const prefersReducedMotion = useReducedMotion();
  const spec = SIZE_SPECS[size];
  const chestVal = convertMeasure(spec.chestIn, unit);
  const lengthVal = convertMeasure(spec.lengthIn, unit);
  const sleeveVal = convertMeasure(spec.sleeveIn, unit);
  const proportionPct = getProportionPercent(size);
  const unitSuffix = unit === 'IN' ? '"' : ' cm';

  const summaryLine = `Size ${size} (${spec.label}) • Chest ${formatMeasureWithUnit(
    spec.chestIn,
    unit,
  )} × Height ${formatMeasureWithUnit(spec.lengthIn, unit)}`;

  // Magnetic CTA hover pull
  const ctaRef = useRef<HTMLButtonElement | null>(null);
  const rawPullX = useMotionValue(0);
  const rawPullY = useMotionValue(0);
  const pullX = useSpring(rawPullX, { stiffness: 260, damping: 20 });
  const pullY = useSpring(rawPullY, { stiffness: 260, damping: 20 });

  const handleCtaPointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (prefersReducedMotion || !ctaRef.current) return;
      const rect = ctaRef.current.getBoundingClientRect();
      const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
      const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 6;
      rawPullX.set(dx);
      rawPullY.set(dy);
    },
    [prefersReducedMotion, rawPullX, rawPullY],
  );

  const handleCtaPointerLeave = useCallback(() => {
    rawPullX.set(0);
    rawPullY.set(0);
  }, [rawPullX, rawPullY]);

  return (
    <motion.section
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
      aria-label="Stage 1 Garment Size Selection"
      className="flex flex-col justify-between gap-4 h-full"
    >
      {/* STEP 01 — SELECT YOUR SIZE */}
      <div className="rounded-2xl border border-blue-400/20 bg-[#060f23]/80 backdrop-blur-md p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-3.5 min-h-[34px]">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="font-mono text-[11px] tracking-[0.14em] text-blue-400 uppercase whitespace-nowrap">
              Stage 01
            </span>
            <h2 className="text-sm font-semibold text-slate-100 whitespace-nowrap">
              Select Your Size
            </h2>
          </div>

          <AnimatePresence>
            {showUnitToggle && (
              <motion.div
                key="stage1-unit-toggle"
                role="group"
                aria-label="Measurement unit"
                data-testid="size-unit-toggle"
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.85, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.85, y: -4 }}
                transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                className="inline-flex items-center p-1 rounded-xl border border-blue-400/25 bg-[#040b1a]/95 shadow-[0_8px_22px_rgba(2,6,23,0.65)] shrink-0"
              >
                {(
                  [
                    { id: 'IN', label: 'Inches' },
                    { id: 'CM', label: 'CM' },
                  ] as const
                ).map((u) => {
                  const isSelected = unit === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onUnitChange(u.id)}
                      className={`relative px-2.5 py-1 font-mono text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                        isSelected ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="unitTogglePill"
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                          className="absolute inset-0 rounded-lg bg-blue-600 shadow-[0_0_16px_rgba(37,99,235,0.45)]"
                        />
                      )}
                      <span className="relative z-10">{u.label}</span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div
          className="grid grid-cols-4 sm:grid-cols-7 gap-2"
          role="radiogroup"
          aria-label="Garment size"
        >
          {SIZE_ORDER.map((code) => {
            const item = SIZE_SPECS[code];
            const isSelected = size === code;
            const tileChest = convertMeasure(item.chestIn, unit);
            return (
              <motion.button
                key={code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={`Size ${code}, chest ${tileChest}${unitSuffix}`}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                onClick={() => onSelectSize(code)}
                className={`relative flex flex-col items-center justify-center py-3 px-1 rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                  isSelected
                    ? 'border-blue-400/60 bg-blue-600/20 text-white'
                    : 'border-blue-400/15 bg-[#040b1a]/70 text-slate-300 hover:border-blue-400/35 hover:text-white'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="stage1SizeGlowRing"
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className="pointer-events-none absolute -inset-[1px] rounded-xl border-2 border-blue-400 shadow-[0_0_20px_rgba(59,130,246,0.35)]"
                  />
                )}
                <span className="relative z-10 font-display text-base sm:text-lg font-bold tracking-wide leading-none">
                  {code}
                </span>
                <span className="relative z-10 mt-1.5 font-mono text-[10.5px] text-blue-200/85 tabular-nums whitespace-nowrap">
                  <RollingNumber value={tileChest} suffix={unit === 'IN' ? '"' : ''} />
                </span>
              </motion.button>
            );
          })}
        </div>
        <p className="mt-2.5 font-mono text-[11px] text-slate-400">{spec.fitNote}</p>
      </div>

      {/* SIZE MEASUREMENTS CARD */}
      <div className="rounded-2xl border border-blue-400/20 bg-[#060f23]/80 backdrop-blur-md p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-4 mb-3.5">
            <h2 className="text-sm font-semibold text-slate-100">Size Measurements</h2>
            <span className="font-mono text-[11px] text-blue-300 uppercase">
              Size {size} · Flat Garment
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
            {/* Chest Width */}
            <div
              ref={(el) => {
                measurementRefs.current.chest = el;
              }}
              onMouseEnter={() => onHotspotChange('chest')}
              onMouseLeave={() => onHotspotChange(null)}
              data-testid="measurement-card-chest"
              className={`rounded-xl border p-3 sm:p-3.5 transition-all duration-200 ${
                activeHotspot === 'chest'
                  ? 'border-blue-400 bg-blue-600/15 shadow-[0_0_24px_rgba(59,130,246,0.28)]'
                  : 'border-blue-400/15 bg-[#040b1a]/75'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">Chest Width</span>
                <span className="font-mono text-[10px] text-blue-300/80 uppercase">W</span>
              </div>
              <div className="mt-1.5 font-mono text-xl sm:text-2xl font-semibold text-white tabular-nums">
                <RollingNumber value={chestVal} suffix={unitSuffix} />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Armpit to armpit flat</p>
            </div>

            {/* T-Shirt Height */}
            <div
              ref={(el) => {
                measurementRefs.current.length = el;
              }}
              onMouseEnter={() => onHotspotChange('length')}
              onMouseLeave={() => onHotspotChange(null)}
              data-testid="measurement-card-length"
              className={`rounded-xl border p-3 sm:p-3.5 transition-all duration-200 ${
                activeHotspot === 'length'
                  ? 'border-blue-400 bg-blue-600/15 shadow-[0_0_24px_rgba(59,130,246,0.28)]'
                  : 'border-blue-400/15 bg-[#040b1a]/75'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">T-Shirt Height</span>
                <span className="font-mono text-[10px] text-blue-300/80 uppercase">H</span>
              </div>
              <div className="mt-1.5 font-mono text-xl sm:text-2xl font-semibold text-white tabular-nums">
                <RollingNumber value={lengthVal} suffix={unitSuffix} />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">High shoulder point to hem</p>
            </div>

            {/* Collar & Sleeve Span */}
            <div
              ref={(el) => {
                measurementRefs.current.collar = el;
              }}
              onMouseEnter={() => onHotspotChange('collar')}
              onMouseLeave={() => onHotspotChange(null)}
              data-testid="measurement-card-collar"
              className={`col-span-2 sm:col-span-1 rounded-xl border p-3 sm:p-3.5 transition-all duration-200 ${
                activeHotspot === 'collar'
                  ? 'border-blue-400 bg-blue-600/15 shadow-[0_0_20px_rgba(59,130,246,0.24)]'
                  : 'border-blue-400/15 bg-[#040b1a]/75'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">Sleeve &amp; Collar</span>
                <span className="font-mono text-[10px] text-blue-300/80 uppercase">CUT</span>
              </div>
              <div className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
                <RollingNumber value={sleeveVal} suffix={unitSuffix} />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Raglan sleeve drop length</p>
            </div>
          </div>
        </div>

        {/* Visual Proportion Bar Across S–XXL */}
        <div className="mt-4 pt-3.5 border-t border-blue-400/15">
          <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 mb-1.5">
            <span>GARMENT SCALE SPECTRUM</span>
            <span className="text-blue-300 tabular-nums">{proportionPct}%</span>
          </div>
          <div className="relative h-2 rounded-full bg-[#040b1a] border border-blue-400/20 overflow-hidden">
            <motion.div
              animate={{ width: `${proportionPct}%` }}
              transition={{ type: 'spring', stiffness: 200, damping: 26 }}
              className="h-full rounded-full bg-gradient-to-r from-blue-600 via-blue-500 to-sky-400"
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-500">
            {SIZE_ORDER.map((code) => (
              <span
                key={code}
                className={code === size ? 'text-blue-300 font-semibold' : 'text-slate-500'}
              >
                {code}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* STAGE 1 CONFIRM & SCROLL TO STAGE 2 BAR */}
      <div className="rounded-2xl border border-blue-400/25 bg-[#07122a]/90 backdrop-blur-md p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-2">
          <span className="font-mono text-[10px] tracking-[0.14em] text-blue-300/80 uppercase">
            Selected Fit Specification
          </span>
          {sizeConfirmed && (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-sky-300 uppercase">
              <Check className="w-3 h-3" />
              <span>Size Locked</span>
            </span>
          )}
        </div>

        <p
          data-testid="stage1-selection-summary"
          className="font-mono text-xs sm:text-[13px] font-medium text-white tabular-nums mb-3.5"
        >
          {summaryLine}
        </p>

        <motion.button
          ref={ctaRef}
          type="button"
          onPointerMove={handleCtaPointerMove}
          onPointerLeave={handleCtaPointerLeave}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
          style={prefersReducedMotion ? undefined : { x: pullX, y: pullY }}
          onClick={onConfirmAndContinue}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_12px_32px_-8px_rgba(37,99,235,0.65)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
        >
          <span>Confirm Size &amp; Continue to Number</span>
          <ArrowDown className="w-4 h-4" />
        </motion.button>
      </div>
    </motion.section>
  );
}
