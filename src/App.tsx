import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  DEFAULT_CONFIG,
  HotspotId,
  SizeCode,
  UnitSystem,
} from './utils/sizing';
import {
  INITIAL_RESERVATIONS,
  JerseyReservation,
  PublicSlot,
  ReservationMap,
  ordersListToSlotMap,
  pickRandomAvailableNumber,
} from './utils/reservation';
import { LandingHeroSection } from './components/LandingHeroSection';
import { GarmentBlueprintStage } from './components/GarmentBlueprintStage';
import { Stage1SizingPanel } from './components/Stage1SizingPanel';
import { Stage2ReservationSection } from './components/Stage2ReservationSection';
import { HotspotLaserConnector } from './components/HotspotLaserConnector';

export default function App() {
  const prefersReducedMotion = useReducedMotion();

  // Shared configuration state across Stage 1 & Stage 2
  const [size, setSize] = useState<SizeCode>(DEFAULT_CONFIG.size);
  const [unit, setUnit] = useState<UnitSystem>(DEFAULT_CONFIG.unit);
  const [manualFlipped, setManualFlipped] = useState<boolean>(false);
  const [sizeConfirmed, setSizeConfirmed] = useState<boolean>(false);
  const [scanTrigger, setScanTrigger] = useState<number>(0);

  // Customization & reservation state
  const [fullName, setFullName] = useState<string>('');
  const [playerName, setPlayerName] = useState<string>(DEFAULT_CONFIG.playerName);
  const [jerseyNumber, setJerseyNumber] = useState<number>(DEFAULT_CONFIG.jerseyNumber);
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [reservations, setReservations] = useState<ReservationMap>(INITIAL_RESERVATIONS);
  const [lastReservation, setLastReservation] = useState<JerseyReservation | null>(null);

  // Stage 1 Hotspot inspection state
  const [hoveredHotspot, setHoveredHotspot] = useState<HotspotId | null>(null);
  const [pinnedHotspot, setPinnedHotspot] = useState<HotspotId | null>(null);
  const activeHotspot = hoveredHotspot ?? pinnedHotspot;

  const [logoError, setLogoError] = useState(false);
  const [inStage1, setInStage1] = useState(false);
  const [inStage2, setInStage2] = useState(false);

  const stage1Ref = useRef<HTMLElement | null>(null);
  const stage2Ref = useRef<HTMLElement | null>(null);

  const hotspotRefs = useRef<Record<HotspotId, HTMLButtonElement | null>>({
    chest: null,
    length: null,
    collar: null,
  });

  const measurementRefs = useRef<Record<HotspotId, HTMLDivElement | null>>({
    chest: null,
    length: null,
    collar: null,
  });

  // Sync live squad slots from backend (Supabase or server store)
  const syncSlotsFromServer = useCallback(async () => {
    try {
      const res = await fetch('/api/slots');
      if (!res.ok) return;
      const data = (await res.json()) as { slots?: PublicSlot[] };
      if (Array.isArray(data.slots)) {
        const nextMap = ordersListToSlotMap(data.slots);
        setReservations(nextMap);
        setJerseyNumber((current) =>
          nextMap[current] ? pickRandomAvailableNumber(nextMap) ?? current : current,
        );
      }
    } catch {
      // Keep existing state if server is temporarily unreachable
    }
  }, []);

  useEffect(() => {
    syncSlotsFromServer();
  }, [syncSlotsFromServer]);

  // Track cleanly when Stage 1 (size selection) or Stage 2 is active in viewport
  useEffect(() => {
    const handleScroll = () => {
      if (!stage2Ref.current) return;
      const stage1Rect = stage1Ref.current?.getBoundingClientRect();
      const stage2Rect = stage2Ref.current.getBoundingClientRect();
      const triggerLine =
        window.innerWidth < 1024
          ? Math.max(window.innerHeight * 0.56, 420)
          : window.innerHeight * 0.45;
      const nextInStage2 = stage2Rect.top <= triggerLine;
      const nextInStage1 = Boolean(
        stage1Rect &&
          !nextInStage2 &&
          stage1Rect.top <= window.innerHeight * 0.78 &&
          stage1Rect.bottom > 80,
      );
      setInStage1((prev) => (prev === nextInStage1 ? prev : nextInStage1));
      setInStage2((prev) => (prev === nextInStage2 ? prev : nextInStage2));
      if (nextInStage2) {
        setHoveredHotspot(null);
      }
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const selectedReservation = reservations[jerseyNumber];
  const isOwnReservation = Boolean(
    lastReservation && selectedReservation && lastReservation.number === jerseyNumber,
  );
  const isSelectedTaken = Boolean(selectedReservation) && !isOwnReservation;

  const handleSelectSize = useCallback((nextSize: SizeCode) => {
    setSize(nextSize);
  }, []);

  const handleConfirmAndContinue = useCallback(() => {
    setSizeConfirmed(true);
    setScanTrigger((c) => c + 1);
    setManualFlipped(false);
    setHoveredHotspot(null);
    setPinnedHotspot(null);
    stage2Ref.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [prefersReducedMotion]);

  const handleChangeSize = useCallback(() => {
    setManualFlipped(false);
    stage1Ref.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [prefersReducedMotion]);

  const handleStage1Reset = useCallback(() => {
    setManualFlipped(false);
    setHoveredHotspot(null);
    setPinnedHotspot(null);
  }, []);

  const handlePlayerNameChange = useCallback((nextName: string) => {
    setPlayerName(nextName);
    setManualFlipped(false);
  }, []);

  const handleNumberChange = useCallback((nextNum: number) => {
    setJerseyNumber(nextNum);
    setManualFlipped(false);
  }, []);

  const handleReserve = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          jerseyName: playerName,
          jerseyNumber,
          size,
          finish: 'gold',
          email,
          phone,
        }),
      });
      const data = (await res.json()) as {
        order?: JerseyReservation;
        slot?: PublicSlot;
        error?: string;
      };
      if (!res.ok || !data.order || !data.slot) {
        if (res.status === 409) {
          await syncSlotsFromServer();
        }
        return { ok: false, error: data.error ?? 'Unable to reserve this number.' };
      }

      setReservations((prev) => ({
        ...prev,
        [data.slot!.number]: data.slot!,
      }));
      setLastReservation(data.order);
      setManualFlipped(false);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while saving your reservation.' };
    }
  }, [
    email,
    fullName,
    jerseyNumber,
    phone,
    playerName,
    size,
    syncSlotsFromServer,
  ]);

  const handleResetReservations = useCallback(async () => {
    try {
      const res = await fetch('/api/reservations/reset', {
        method: 'POST',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { slots?: PublicSlot[] };
      if (Array.isArray(data.slots)) {
        const nextMap = ordersListToSlotMap(data.slots);
        setReservations(nextMap);
        setLastReservation(null);
        if (nextMap[jerseyNumber]) {
          const nextAvail = pickRandomAvailableNumber(nextMap);
          if (nextAvail !== null) setJerseyNumber(nextAvail);
        }
      }
    } catch {
      // Ignore transient network errors on reset
    }
  }, [jerseyNumber]);

  const handleHotspotToggle = useCallback((hotspot: HotspotId) => {
    setPinnedHotspot((prev) => (prev === hotspot ? null : hotspot));
  }, []);

  const handleScrollToStage1 = useCallback(() => {
    stage1Ref.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [prefersReducedMotion]);

  const handleScrollToStage2 = useCallback(() => {
    setScanTrigger((c) => c + 1);
    stage2Ref.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [prefersReducedMotion]);

  return (
    <div
      className="relative min-h-screen flex flex-col justify-between text-slate-100 [overflow-x:clip]"
      style={{
        background:
          'linear-gradient(160deg, #030917 0%, #051128 50%, #091833 100%)',
      }}
    >
      {/* Animated Blueprint Dot-Grid & Ambient Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 blueprint-dot-grid opacity-55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-48 left-1/3 h-[560px] w-[560px] rounded-full bg-blue-600/12 blur-[140px]"
      />

      {/* Cross-Panel Glowing Laser Connector (Stage 1) */}
      {(
        <HotspotLaserConnector
          activeHotspot={activeHotspot}
          hotspotRefs={hotspotRefs}
          measurementRefs={measurementRefs}
          sizeKey={`${size}-${manualFlipped}`}
        />
      )}

      {/* TOP BAR */}
      <div className="relative z-30 border-b border-blue-400/15 bg-[#030917]/85 backdrop-blur-md">
        <motion.header
          initial={prefersReducedMotion ? false : { opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[1420px] mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4"
        >
          <a
            href="#hero-showcase"
            aria-label="Rotaract NIBM Home"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({
                top: 0,
                behavior: prefersReducedMotion ? 'auto' : 'smooth',
              });
            }}
            className="flex items-center gap-3 min-w-0 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded"
          >
            {!logoError ? (
              <img
                src="/assets/aistudio/club_logo_5bcb92c0.png"
                alt="Rotaract NIBM logo"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-8 sm:h-10 w-auto object-contain select-none"
              />
            ) : (
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
                Rotaract NIBM
              </span>
            )}
            <span className="hidden sm:inline font-mono text-[10px] tracking-[0.14em] text-blue-300/80 uppercase border-l border-blue-400/20 pl-3">
              2026 Kit
            </span>
          </a>

          {(
            <nav
              aria-label="Page sections"
              className="hidden md:flex items-center gap-6 text-xs font-mono tracking-[0.08em] text-slate-300 uppercase"
            >
              <a
                href="#hero-showcase"
                onClick={(e) => {
                  e.preventDefault();
                  window.scrollTo({
                    top: 0,
                    behavior: prefersReducedMotion ? 'auto' : 'smooth',
                  });
                }}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Showcase
              </a>
              <a
                href="#stage-size"
                onClick={(e) => {
                  e.preventDefault();
                  handleScrollToStage1();
                }}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Size &amp; Chest
              </a>
              <a
                href="#stage-reserve"
                onClick={(e) => {
                  e.preventDefault();
                  handleScrollToStage2();
                }}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Numbers
              </a>
            </nav>
          )}
        </motion.header>
      </div>

      {/* FULL-BLEED LANDING HERO 3D JERSEY SHOWCASE */}
      {(
        <LandingHeroSection onStartConfiguring={handleScrollToStage1} />
      )}

      {/* Main Content Container */}
      <div className="relative w-full max-w-[1420px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex-1 flex flex-col gap-6">
        {(
          /* UNIFIED TWO-COLUMN SCROLL STAGE: STICKY CENTER-ZOOM BLUEPRINT (LEFT) + STAGE 1 & 2 FLOW (RIGHT) */
          <div className="grid grid-cols-1 lg:grid-cols-[420px_minmax(0,1fr)] xl:grid-cols-[460px_minmax(0,1fr)] gap-5 lg:gap-6 items-start">
            {/* PERSISTENT STICKY 3D JERSEY STAGE (IN-PLACE ON DESKTOP & STICKY COMPACT ON MOBILE) */}
            <div className="sticky top-2 lg:top-6 z-40">
              <GarmentBlueprintStage
                size={size}
                unit={unit}
                playerName={playerName}
                jerseyNumber={jerseyNumber}
                activeHotspot={activeHotspot}
                scanTrigger={scanTrigger}
                inStage2={inStage2}
                manualFlipped={manualFlipped}
                isReserved={isSelectedTaken}
                isOwnedByUser={isOwnReservation}
                reservedBy={selectedReservation?.fullName}
                onSetManualFlip={setManualFlipped}
                onReset={handleStage1Reset}
                onChangeSize={handleChangeSize}
                onHotspotChange={setHoveredHotspot}
                onHotspotToggle={handleHotspotToggle}
                hotspotRefs={hotspotRefs}
              />
            </div>

            {/* SCROLLABLE RIGHT COLUMN: STAGE 1 SIZING -> STAGE 2 RESERVATION */}
            <div className="relative z-20 flex flex-col gap-12 lg:gap-24 min-w-0">
              {/* STAGE 1 — SIZE SELECTION */}
              <section ref={stage1Ref} id="stage-size" className="scroll-mt-[290px] sm:scroll-mt-[335px] lg:scroll-mt-6 flex flex-col">
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
                  className="mb-5 flex flex-wrap items-end justify-between gap-3"
                >
                  <h2
                    className="font-display font-bold tracking-tight text-white leading-[1.02]"
                    style={{
                      fontSize: 'clamp(2.15rem, 3.6vw, 3.05rem)',
                      textWrap: 'balance',
                    }}
                  >
                    Find Your Perfect Fit.
                  </h2>

                  <div className="inline-flex items-center gap-2 rounded-lg border border-blue-400/25 bg-[#061229]/80 px-3 py-1.5 font-mono text-[11px] tracking-[0.14em] text-blue-200 uppercase whitespace-nowrap shrink-0">
                    <span>CLASSIC TAILORED FIT</span>
                  </div>
                </motion.div>

                <Stage1SizingPanel
                  size={size}
                  unit={unit}
                  showUnitToggle={inStage1}
                  sizeConfirmed={sizeConfirmed}
                  activeHotspot={activeHotspot}
                  onSelectSize={handleSelectSize}
                  onUnitChange={setUnit}
                  onHotspotChange={setHoveredHotspot}
                  onConfirmAndContinue={handleConfirmAndContinue}
                  measurementRefs={measurementRefs}
                />
              </section>

              {/* STAGE 2 — JERSEY DETAILS & SINGLE-OWNER NUMBER GRID (1-100) */}
              <section ref={stage2Ref} id="stage-reserve" className="scroll-mt-[320px] sm:scroll-mt-[360px] lg:scroll-mt-6">
                <Stage2ReservationSection
                  size={size}
                  unit={unit}
                  playerName={playerName}
                  jerseyNumber={jerseyNumber}
                  fullName={fullName}
                  email={email}
                  phone={phone}
                  reservations={reservations}
                  lastReservation={lastReservation}
                  onFullNameChange={setFullName}
                  onPlayerNameChange={handlePlayerNameChange}
                  onNumberChange={handleNumberChange}
                  onEmailChange={setEmail}
                  onPhoneChange={setPhone}
                  onReserve={handleReserve}
                  onResetReservations={handleResetReservations}
                />
              </section>
            </div>
          </div>
        )}

        {/* BOTTOM BAR */}
        <footer className="relative z-20 mt-8 pt-4 border-t border-blue-400/15 flex items-center justify-between gap-4 font-mono text-[11px] tracking-[0.14em] text-slate-400 uppercase">
          <span>ROTARACT NIBM · OFFICIAL MERCHANDISE</span>
          <span>SIZE GUIDE &amp; SQUAD REGISTRY / 2026</span>
        </footer>
      </div>
    </div>
  );
}
