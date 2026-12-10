import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { ArrowUp, Layers, MoveHorizontal, RotateCcw, X } from 'lucide-react';
import {
  HotspotId,
  SIZE_SPECS,
  SizeCode,
  UnitSystem,
  ViewSide,
  convertMeasure,
  formatBadgeNumber,
  formatJerseyNumber,
  formatMeasureWithUnit,
} from '../utils/sizing';
import { RollingNumber } from './RollingNumber';
import { angleVisibility, wrapAngle180 } from '../utils/choreography';

interface GarmentBlueprintStageProps {
  size: SizeCode;
  unit: UnitSystem;
  playerName: string;
  jerseyNumber: number;
  activeHotspot: HotspotId | null;
  scanTrigger: number;
  inStage2: boolean;
  manualFlipped: boolean;
  isReserved: boolean;
  isOwnedByUser: boolean;
  reservedBy?: string;
  onSetManualFlip: (flipped: boolean) => void;
  onReset: () => void;
  onChangeSize: () => void;
  onHotspotChange: (hotspot: HotspotId | null) => void;
  onHotspotToggle: (hotspot: HotspotId) => void;
  hotspotRefs: React.MutableRefObject<Record<HotspotId, HTMLButtonElement | null>>;
}

const SPRING_MORPH = {
  type: 'spring' as const,
  stiffness: 185,
  damping: 24,
  mass: 0.9,
};

const STAGE_W = 480;
const STAGE_H = 440;
const BASE_JERSEY_H = 286;
const BASE_JERSEY_W = BASE_JERSEY_H * (755 / 1031);
const BASE_SIDE_W = BASE_JERSEY_H * (389 / 1035);
const JERSEY_CENTER_X = 240;
const JERSEY_CENTER_Y = 226;

export function GarmentBlueprintStage({
  size,
  unit,
  playerName,
  jerseyNumber,
  activeHotspot,
  scanTrigger,
  inStage2,
  manualFlipped,
  isReserved,
  isOwnedByUser,
  reservedBy,
  onSetManualFlip,
  onReset,
  onChangeSize,
  onHotspotChange,
  onHotspotToggle,
  hotspotRefs,
}: GarmentBlueprintStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [shimmerKey, setShimmerKey] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Interactive 3D drag-to-orbit state (allows smooth in-place 360° inspection without leaving the card)
  const dragOriginRef = useRef<{ startX: number; baseOrbit: number } | null>(null);
  const [isDraggingOrbit, setIsDraggingOrbit] = useState(false);
  const rawOrbitOffset = useMotionValue(0);

  useEffect(() => {
    setShimmerKey((k) => k + 1);
  }, [playerName, jerseyNumber]);

  // Reset manual drag orbit whenever stage view flips cleanly between Front/Back
  useEffect(() => {
    rawOrbitOffset.set(0);
  }, [inStage2, manualFlipped, rawOrbitOffset]);

  const spec = SIZE_SPECS[size];
  const chestVal = convertMeasure(spec.chestIn, unit);
  const lengthVal = convertMeasure(spec.lengthIn, unit);
  const unitSuffix = unit === 'IN' ? '"' : ' cm';

  // Exact blueprint geometry matching scaled photographic garment cutout
  const geom = useMemo(() => {
    const renderedW = BASE_JERSEY_W * spec.scaleX;
    const renderedH = BASE_JERSEY_H * spec.scaleY;
    const imgLeft = JERSEY_CENTER_X - renderedW / 2;
    const imgRight = JERSEY_CENTER_X + renderedW / 2;
    const imgTop = JERSEY_CENTER_Y - renderedH / 2;
    const imgBottom = JERSEY_CENTER_Y + renderedH / 2;

    return {
      renderedW,
      renderedH,
      imgLeft,
      imgRight,
      imgTop,
      imgBottom,
      torsoLeft: imgLeft + renderedW * 0.19,
      torsoRight: imgLeft + renderedW * 0.81,
      chestY: imgTop + renderedH * 0.39,
      collarRightX: imgLeft + renderedW * 0.64,
      collarPinX: imgLeft + renderedW * 0.39,
      collarPinY: imgTop + renderedH * 0.08,
    };
  }, [spec.scaleX, spec.scaleY]);

  // In-place Front (0°) <-> Back (180°) flip spring (zero center-screen flight)
  const targetSideDeg =
    (inStage2 && !manualFlipped) || (!inStage2 && manualFlipped) ? 180 : 0;
  const rawBaseDeg = useMotionValue(targetSideDeg);
  useEffect(() => {
    rawBaseDeg.set(targetSideDeg);
  }, [targetSideDeg, rawBaseDeg]);

  const baseFlipSpring = useSpring(rawBaseDeg, {
    stiffness: 145,
    damping: 21,
    mass: 0.85,
  });
  const orbitSpring = useSpring(rawOrbitOffset, {
    stiffness: 165,
    damping: 22,
    mass: 0.8,
  });

  const combinedDeg = useTransform(
    [baseFlipSpring, orbitSpring],
    ([baseDeg, orbitDeg]: number[]) => {
      if (prefersReducedMotion) return targetSideDeg;
      return baseDeg + orbitDeg;
    },
  );

  // 4-Face 3D Turntable Angles & Crossfade Opacities (Front 0°, Right 90°, Back 180°, Left 270°)
  const frontRotateY = useTransform(combinedDeg, (d) => wrapAngle180(d));
  const frontOpacity = useTransform(combinedDeg, (d) => angleVisibility(d, 0));

  const rightRotateY = useTransform(combinedDeg, (d) => wrapAngle180(d - 90));
  const rightOpacity = useTransform(combinedDeg, (d) => angleVisibility(d, 90));

  const backRotateY = useTransform(combinedDeg, (d) => wrapAngle180(d - 180));
  const backOpacity = useTransform(combinedDeg, (d) => angleVisibility(d, 180));

  const leftRotateY = useTransform(combinedDeg, (d) => wrapAngle180(d - 270));
  const leftOpacity = useTransform(combinedDeg, (d) => angleVisibility(d, 270));

  const effectiveView: ViewSide = targetSideDeg === 180 ? 'back' : 'front';

  // 3D Pointer Gimbal Tilt & Dynamic Rim Lighting
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawGlowX = useMotionValue(50);
  const rawGlowY = useMotionValue(44);
  const rawShadowX = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, { stiffness: 160, damping: 22 });
  const rotateY = useSpring(rawRotateY, { stiffness: 160, damping: 22 });
  const glowX = useSpring(rawGlowX, { stiffness: 130, damping: 24 });
  const glowY = useSpring(rawGlowY, { stiffness: 130, damping: 24 });
  const shadowX = useSpring(rawShadowX, { stiffness: 150, damping: 22 });

  const volumetricGradient = useMotionTemplate`radial-gradient(410px circle at ${glowX}% ${glowY}%, rgba(56, 189, 248, 0.28), rgba(37, 99, 235, 0.16) 40%, transparent 74%)`;

  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (prefersReducedMotion || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      rawRotateY.set(nx * 10);
      rawRotateX.set(-ny * 8);
      rawGlowX.set(50 + nx * 18);
      rawGlowY.set(44 + ny * 16);
      rawShadowX.set(-nx * 20);
    },
    [prefersReducedMotion, rawGlowX, rawGlowY, rawRotateX, rawRotateY, rawShadowX],
  );

  const handleStagePointerLeave = useCallback(() => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawGlowX.set(50);
    rawGlowY.set(44);
    rawShadowX.set(0);
  }, [rawGlowX, rawGlowY, rawRotateX, rawRotateY, rawShadowX]);

  // Interactive 3D Drag-to-Orbit handlers
  const handleViewportPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (prefersReducedMotion) return;
      if ((e.target as HTMLElement).closest('button')) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragOriginRef.current = {
        startX: e.clientX,
        baseOrbit: rawOrbitOffset.get(),
      };
      setIsDraggingOrbit(true);
    },
    [prefersReducedMotion, rawOrbitOffset],
  );

  const handleViewportPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragOriginRef.current) return;
      const dx = e.clientX - dragOriginRef.current.startX;
      rawOrbitOffset.set(dragOriginRef.current.baseOrbit + dx * 0.85);
    },
    [rawOrbitOffset],
  );

  const handleViewportPointerUp = useCallback(() => {
    if (!dragOriginRef.current) return;
    dragOriginRef.current = null;
    setIsDraggingOrbit(false);
  }, []);

  const handleResetClick = useCallback(() => {
    handleStagePointerLeave();
    rawOrbitOffset.set(0);
    onReset();
  }, [handleStagePointerLeave, onReset, rawOrbitOffset]);

  const handleSelectViewSide = useCallback(
    (target: ViewSide) => {
      rawOrbitOffset.set(0);
      const wantBack = target === 'back';
      onSetManualFlip(inStage2 !== wantBack);
    },
    [inStage2, onSetManualFlip, rawOrbitOffset],
  );

  const hasCustomName = playerName.trim().length > 0;
  const displayName = hasCustomName ? playerName.trim() : 'YOUR NAME';
  const displayNumber = formatJerseyNumber(jerseyNumber);
  const badgeNumber = formatBadgeNumber(jerseyNumber);
  const nameChars = displayName.split('');
  const numberDigits = displayNumber.split('');

  const topGuideY = Math.max(46, geom.imgTop - 20);
  const rightGuideX = Math.min(454, geom.imgRight + 38);

  const hotspotCoords: Record<
    HotspotId,
    { leftPct: number; topPct: number; label: string; tooltipPos: string }
  > = {
    chest: {
      leftPct: (JERSEY_CENTER_X / STAGE_W) * 100,
      topPct: (geom.chestY / STAGE_H) * 100,
      label: 'Chest Width',
      tooltipPos: 'bottom-full mb-2 left-1/2 -translate-x-1/2',
    },
    length: {
      leftPct: (rightGuideX / STAGE_W) * 100,
      topPct: (((geom.imgTop + geom.imgBottom) * 0.62) / STAGE_H) * 100,
      label: 'T-Shirt Height',
      tooltipPos: 'right-full mr-2',
    },
    collar: {
      leftPct: (geom.collarPinX / STAGE_W) * 100,
      topPct: (geom.collarPinY / STAGE_H) * 100,
      label: 'Collar & Sleeve',
      tooltipPos: 'bottom-full mb-2 left-1/2 -translate-x-1/2',
    },
  };

  const jerseyBoxStyle: React.CSSProperties = {
    left: `${(JERSEY_CENTER_X / STAGE_W) * 100}%`,
    top: `${(JERSEY_CENTER_Y / STAGE_H) * 100}%`,
    width: `${(BASE_JERSEY_W / STAGE_W) * 100}%`,
    height: `${(BASE_JERSEY_H / STAGE_H) * 100}%`,
    containerType: 'inline-size',
  };

  const sideBoxStyle: React.CSSProperties = {
    left: `${(JERSEY_CENTER_X / STAGE_W) * 100}%`,
    top: `${(JERSEY_CENTER_Y / STAGE_H) * 100}%`,
    width: `${(BASE_SIDE_W / STAGE_W) * 100}%`,
    height: `${(BASE_JERSEY_H / STAGE_H) * 100}%`,
  };

  return (
    <>
      <motion.section
        ref={stageRef}
        aria-label="Interactive 3D Garment Blueprint Stage"
        onPointerMove={handleStagePointerMove}
        onPointerLeave={handleStagePointerLeave}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="relative flex flex-col justify-between rounded-2xl border border-blue-400/20 bg-[#060f23]/92 lg:bg-[#060f23]/80 backdrop-blur-md shadow-[0_18px_50px_rgba(2,8,23,0.85)] lg:shadow-[0_24px_80px_rgba(2,8,23,0.75)]"
      >
        {/* Background blueprint framing & volumetric 3D glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
        >
          <div
            className="absolute inset-0 blueprint-dot-grid opacity-55"
            style={{
              maskImage:
                'radial-gradient(circle at 50% 48%, black 38%, rgba(0,0,0,0.45) 75%, transparent 100%)',
            }}
          />

          <motion.div
            className="pointer-events-none absolute inset-0"
            style={{ background: volumetricGradient }}
          />

          {/* Confirmation Blueprint Scanner Sweep Line */}
          <AnimatePresence>
            {scanTrigger > 0 && (
              <motion.div
                key={scanTrigger}
                initial={{ y: '-8%', opacity: 0.95 }}
                animate={{ y: '108%', opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute inset-x-0 top-0 z-30 h-20"
                style={{
                  background:
                    'linear-gradient(to bottom, transparent 0%, rgba(59, 130, 246, 0.22) 65%, rgba(96, 165, 250, 0.95) 98%, transparent 100%)',
                }}
              />
            )}
          </AnimatePresence>
        </div>

        {/* Stage Top Telemetry Bar */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-3 sm:px-5 py-2 lg:py-3.5 rounded-t-2xl border-b border-blue-400/15 bg-[#040b1a]/75">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0 shadow-[0_0_8px_rgba(251,191,36,0.75)]" />
            <span className="font-mono text-[9.5px] sm:text-xs tracking-[0.04em] sm:tracking-[0.14em] text-blue-200/90 uppercase whitespace-nowrap">
              <span className="sm:hidden">
                {`${inStage2 ? 'PREVIEW' : '3D KIT'} / ${effectiveView === 'front' ? 'FRONT' : 'BACK'}`}
              </span>
              <span className="hidden sm:inline">
                {`${inStage2 ? 'JERSEY PREVIEW' : '3D KIT STAGE'} / ${effectiveView === 'front' ? 'FRONT' : 'BACK'}`}
              </span>
            </span>
          </div>

          {inStage2 ? (
            <div
              key="badge-stage2"
              data-testid="stage-telemetry-badge"
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 sm:px-2.5 py-0.5 sm:py-1 font-mono text-[9.5px] sm:text-[10px] tracking-[0.08em] sm:tracking-[0.1em] uppercase whitespace-nowrap shrink-0 tabular-nums ${
                isReserved
                  ? 'border-amber-400/45 bg-amber-950/50 text-amber-200'
                  : isOwnedByUser
                    ? 'border-blue-300/60 bg-blue-600/30 text-white'
                    : 'border-blue-400/35 bg-blue-950/60 text-blue-200'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isReserved ? 'bg-amber-400' : isOwnedByUser ? 'bg-blue-300' : 'bg-sky-400'
                }`}
                aria-hidden="true"
              />
              <span>
                SIZE {size} • #{badgeNumber} •{' '}
                {isReserved ? 'TAKEN' : isOwnedByUser ? 'RESERVED' : 'AVAILABLE'}
              </span>
            </div>
          ) : (
            <div
              key="badge-stage1"
              data-testid="stage-telemetry-badge"
              className="font-mono text-[9.5px] sm:text-xs tracking-[0.06em] sm:tracking-[0.12em] text-blue-300 border border-blue-400/25 bg-blue-950/50 px-2 sm:px-3 py-0.5 sm:py-1 rounded-md whitespace-nowrap shrink-0 tabular-nums"
            >
              SIZE {size} SPEC • #{badgeNumber}
            </div>
          )}
        </div>

        {/* Central 3D Interactive Garment Viewport (In-Place Drag-to-Orbit + Pointer Parallax) */}
        <div className="relative z-20 flex-1 flex flex-col items-center justify-center px-2 py-1.5 sm:px-5 lg:py-5">
          <div
            onPointerDown={handleViewportPointerDown}
            onPointerMove={handleViewportPointerMove}
            onPointerUp={handleViewportPointerUp}
            onPointerCancel={handleViewportPointerUp}
            className={`relative w-full max-w-[208px] sm:max-w-[260px] lg:max-w-[440px] aspect-[480/405] lg:aspect-[480/440] touch-pan-y select-none ${
              isDraggingOrbit ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            style={{ perspective: '1300px' }}
          >
            {/* Soft Diffused Grounded Contact Shadow & Ambient Floor Reflection (Zero Hard Borders) */}
            <motion.div
              aria-hidden="true"
              animate={{ scaleX: spec.scaleX }}
              transition={SPRING_MORPH}
              style={{ x: shadowX }}
              className="pointer-events-none absolute left-1/2 bottom-[5%] -translate-x-1/2 w-[56%] h-12 rounded-full bg-blue-500/20 blur-2xl"
            />
            <motion.div
              aria-hidden="true"
              animate={{ scaleX: spec.scaleX }}
              transition={SPRING_MORPH}
              style={{ x: shadowX }}
              className="pointer-events-none absolute left-1/2 bottom-[6.5%] -translate-x-1/2 w-[44%] h-6 rounded-full bg-black/80 blur-xl"
            />

            {/* 3D Tilt & Floating Turntable Wrapper (stays cleanly in-place) */}
            <motion.div
              data-testid="jersey-3d-stage"
              style={{
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }}
              className="relative z-30 w-full h-full will-change-transform"
            >
              <motion.div
                animate={
                  prefersReducedMotion
                    ? undefined
                    : {
                        y: [-3.5, 3.5, -3.5],
                      }
                }
                transition={
                  prefersReducedMotion
                    ? undefined
                    : {
                        duration: 5.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }
                }
                style={{ transformStyle: 'preserve-3d' }}
                className="relative w-full h-full will-change-transform"
              >
                {/* 4-Angle 3D Turntable Container (Front 0° -> Right 90° -> Back 180° -> Left 270°) */}
                <div className="relative w-full h-full" style={{ transformStyle: 'preserve-3d' }}>
                  {/* FRONT FACE (0°) */}
                  <motion.div
                    style={{
                      rotateY: frontRotateY,
                      opacity: frontOpacity,
                      transformStyle: 'preserve-3d',
                      backfaceVisibility: 'hidden',
                    }}
                    className="absolute inset-0 w-full h-full will-change-transform"
                  >
                    <motion.div
                      style={jerseyBoxStyle}
                      animate={{
                        scaleX: spec.scaleX,
                        scaleY: spec.scaleY,
                      }}
                      transition={SPRING_MORPH}
                      className="absolute -translate-x-1/2 -translate-y-1/2 origin-center flex items-center justify-center"
                    >
                      <img
                        src="/assets/jersey-front.png"
                        alt={`Size ${size} Rotaract NIBM jersey front view`}
                        draggable={false}
                        className="w-full h-full object-contain select-none"
                      />
                    </motion.div>
                  </motion.div>

                  {/* RIGHT SIDE PROFILE (90° — Gold Panther Crest) */}
                  <motion.div
                    style={{
                      rotateY: rightRotateY,
                      opacity: rightOpacity,
                      transformStyle: 'preserve-3d',
                      backfaceVisibility: 'hidden',
                      pointerEvents: 'none',
                    }}
                    className="absolute inset-0 w-full h-full will-change-transform"
                  >
                    <motion.div
                      style={sideBoxStyle}
                      animate={{
                        scaleX: spec.scaleX,
                        scaleY: spec.scaleY,
                      }}
                      transition={SPRING_MORPH}
                      className="absolute -translate-x-1/2 -translate-y-1/2 origin-center flex items-center justify-center"
                    >
                      <img
                        src="/assets/jersey-right.png"
                        alt={`Size ${size} Rotaract NIBM jersey right sleeve view`}
                        draggable={false}
                        className="w-full h-full object-contain select-none"
                      />
                    </motion.div>
                  </motion.div>

                  {/* LEFT SIDE PROFILE (270° — RAC NIBM Sleeve Lettering) */}
                  <motion.div
                    style={{
                      rotateY: leftRotateY,
                      opacity: leftOpacity,
                      transformStyle: 'preserve-3d',
                      backfaceVisibility: 'hidden',
                      pointerEvents: 'none',
                    }}
                    className="absolute inset-0 w-full h-full will-change-transform"
                  >
                    <motion.div
                      style={sideBoxStyle}
                      animate={{
                        scaleX: spec.scaleX,
                        scaleY: spec.scaleY,
                      }}
                      transition={SPRING_MORPH}
                      className="absolute -translate-x-1/2 -translate-y-1/2 origin-center flex items-center justify-center"
                    >
                      <img
                        src="/assets/jersey-left.png"
                        alt={`Size ${size} Rotaract NIBM jersey left sleeve view`}
                        draggable={false}
                        className="w-full h-full object-contain select-none"
                      />
                    </motion.div>
                  </motion.div>

                  {/* BACK FACE (180° — Clean Back Cutout + Live Kinetic Name & Number) */}
                  <motion.div
                    style={{
                      rotateY: backRotateY,
                      opacity: backOpacity,
                      transformStyle: 'preserve-3d',
                      backfaceVisibility: 'hidden',
                    }}
                    className="absolute inset-0 w-full h-full will-change-transform"
                  >
                    <motion.div
                      style={jerseyBoxStyle}
                      animate={{
                        scaleX: spec.scaleX,
                        scaleY: spec.scaleY,
                      }}
                      transition={SPRING_MORPH}
                      className="absolute -translate-x-1/2 -translate-y-1/2 origin-center flex items-center justify-center"
                    >
                      <img
                        src="/assets/jersey-back-clean.png"
                        alt={`Size ${size} jersey back view with ${displayName} number ${displayNumber}`}
                        draggable={false}
                        className="w-full h-full object-contain select-none"
                      />

                      {/* Live Kinetic Nameplate */}
                      <div
                        className="pointer-events-none absolute inset-x-[27%] flex items-center justify-center"
                        style={{ top: '15.6%', height: '9%' }}
                      >
                        <div
                          data-testid="jersey-back-name"
                          className="relative flex items-center justify-center uppercase font-bold select-none whitespace-nowrap"
                          style={{
                            fontFamily: 'var(--font-display)',
                            letterSpacing: displayName.length > 9 ? '0.05em' : '0.09em',
                            fontSize:
                              displayName.length > 10
                                ? 'clamp(0.45rem, 7.6cqw, 1.05rem)'
                                : displayName.length > 6
                                  ? 'clamp(0.54rem, 9.1cqw, 1.22rem)'
                                  : 'clamp(0.62rem, 10.6cqw, 1.4rem)',
                            lineHeight: 1,
                          }}
                        >
                          <AnimatePresence mode="popLayout" initial={false}>
                            {nameChars.map((ch, idx) => (
                              <motion.span
                                key={`${idx}-${ch}`}
                                initial={
                                  prefersReducedMotion
                                    ? false
                                    : { opacity: 0, scale: 1.35, y: -4, filter: 'blur(3px)' }
                                }
                                animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
                                exit={{ opacity: 0, scale: 0.75, y: 4 }}
                                transition={{
                                  type: 'spring',
                                  stiffness: 420,
                                  damping: 24,
                                }}
                                className={
                                  !hasCustomName
                                    ? 'inline-block text-amber-200/40'
                                    : 'inline-block drop-shadow-[0_2px_6px_rgba(2,6,23,0.8)]'
                                }
                                style={
                                  hasCustomName
                                    ? {
                                        backgroundImage:
                                          'linear-gradient(165deg, #f7de88 0%, #d4af37 48%, #a67f1a 100%)',
                                        WebkitBackgroundClip: 'text',
                                        WebkitTextFillColor: 'transparent',
                                      }
                                    : undefined
                                }
                              >
                                {ch === ' ' ? '\u00A0' : ch}
                              </motion.span>
                            ))}
                          </AnimatePresence>
                        </div>
                      </div>

                      {/* Live Kinetic Number */}
                      <div
                        className="pointer-events-none absolute inset-x-[24%] flex items-center justify-center"
                        style={{ top: '28.0%', height: '33.5%' }}
                      >
                        <div
                          data-testid="jersey-back-number"
                          className="relative flex items-center justify-center font-extrabold leading-none select-none tabular-nums"
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontSize:
                              displayNumber.length >= 3
                                ? 'clamp(1.45rem, 28cqw, 3.6rem)'
                                : 'clamp(1.85rem, 36cqw, 4.6rem)',
                            letterSpacing: '-0.02em',
                          }}
                        >
                          <AnimatePresence mode="popLayout" initial={false}>
                            {numberDigits.map((digit, idx) => (
                              <motion.span
                                key={`num-${idx}-${digit}`}
                                initial={
                                  prefersReducedMotion
                                    ? false
                                    : { opacity: 0, scale: 0.72, y: 8, filter: 'blur(3px)' }
                                }
                                animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
                                exit={{ opacity: 0, scale: 1.18, y: -8 }}
                                transition={{
                                  type: 'spring',
                                  stiffness: 360,
                                  damping: 22,
                                }}
                                className="inline-block drop-shadow-[0_4px_10px_rgba(2,6,23,0.72)]"
                                style={{
                                  backgroundImage:
                                    'linear-gradient(170deg, #f8e18e 0%, #d4af37 45%, #9f7916 100%)',
                                  WebkitBackgroundClip: 'text',
                                  WebkitTextFillColor: 'transparent',
                                }}
                              >
                                {digit}
                              </motion.span>
                            ))}
                          </AnimatePresence>
                        </div>
                      </div>

                      {/* Subtle Fabric Shimmer Sweep scoped cleanly inside torso print zone */}
                      {!prefersReducedMotion && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-[26%] top-[14%] bottom-[36%] overflow-hidden"
                          style={{
                            maskImage:
                              'linear-gradient(to right, transparent 0%, black 22%, black 78%, transparent 100%)',
                          }}
                        >
                          <div
                            key={shimmerKey}
                            className="foil-shimmer-bar h-full w-14 bg-gradient-to-r from-transparent via-amber-100/20 to-transparent"
                          />
                        </div>
                      )}
                    </motion.div>
                  </motion.div>
                </div>
              </motion.div>
            </motion.div>

            {/* Stage 1 Blueprint Chest Width (W) + T-Shirt Height (H) Guides (hidden in Stage 2 number selection) */}
            {!inStage2 && (
              <div className="pointer-events-none absolute inset-0 z-40">
                <svg
                viewBox="0 0 480 440"
                className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
                aria-hidden="true"
              >
                {/* Top Chest Width Dimension Line (W) */}
                <motion.line
                  initial={false}
                  x1={geom.torsoLeft}
                  y1={topGuideY}
                  x2={geom.torsoRight}
                  y2={topGuideY}
                  animate={{
                    x1: geom.torsoLeft,
                    y1: topGuideY,
                    x2: geom.torsoRight,
                    y2: topGuideY,
                  }}
                  transition={SPRING_MORPH}
                  stroke={activeHotspot === 'chest' ? '#93c5fd' : '#3b82f6'}
                  strokeWidth={activeHotspot === 'chest' ? 1.8 : 1.25}
                  strokeDasharray="4 3"
                />
                <motion.line
                  initial={false}
                  x1={geom.torsoLeft}
                  y1={topGuideY}
                  x2={geom.torsoLeft}
                  y2={geom.chestY}
                  animate={{
                    x1: geom.torsoLeft,
                    y1: topGuideY,
                    x2: geom.torsoLeft,
                    y2: geom.chestY,
                  }}
                  transition={SPRING_MORPH}
                  stroke="#3b82f6"
                  strokeOpacity={activeHotspot === 'chest' ? 0.8 : 0.3}
                  strokeWidth={1}
                  strokeDasharray="2 3"
                />
                <motion.line
                  initial={false}
                  x1={geom.torsoRight}
                  y1={topGuideY}
                  x2={geom.torsoRight}
                  y2={geom.chestY}
                  animate={{
                    x1: geom.torsoRight,
                    y1: topGuideY,
                    x2: geom.torsoRight,
                    y2: geom.chestY,
                  }}
                  transition={SPRING_MORPH}
                  stroke="#3b82f6"
                  strokeOpacity={activeHotspot === 'chest' ? 0.8 : 0.3}
                  strokeWidth={1}
                  strokeDasharray="2 3"
                />
                <motion.line
                  initial={false}
                  x1={geom.torsoLeft}
                  y1={geom.chestY}
                  x2={geom.torsoRight}
                  y2={geom.chestY}
                  animate={{
                    x1: geom.torsoLeft,
                    y1: geom.chestY,
                    x2: geom.torsoRight,
                    y2: geom.chestY,
                  }}
                  transition={SPRING_MORPH}
                  stroke="#60a5fa"
                  strokeOpacity={activeHotspot === 'chest' ? 0.92 : 0.38}
                  strokeWidth={activeHotspot === 'chest' ? 1.6 : 1}
                  strokeDasharray="3 3"
                />

                {/* Right T-Shirt Height Dimension Line (H) */}
                <motion.line
                  initial={false}
                  x1={rightGuideX}
                  y1={geom.imgTop}
                  x2={rightGuideX}
                  y2={geom.imgBottom}
                  animate={{
                    x1: rightGuideX,
                    y1: geom.imgTop,
                    x2: rightGuideX,
                    y2: geom.imgBottom,
                  }}
                  transition={SPRING_MORPH}
                  stroke={activeHotspot === 'length' ? '#93c5fd' : '#3b82f6'}
                  strokeWidth={activeHotspot === 'length' ? 1.8 : 1.25}
                  strokeDasharray="4 3"
                />
                <motion.line
                  initial={false}
                  x1={geom.collarRightX}
                  y1={geom.imgTop}
                  x2={rightGuideX + 5}
                  y2={geom.imgTop}
                  animate={{
                    x1: geom.collarRightX,
                    y1: geom.imgTop,
                    x2: rightGuideX + 5,
                    y2: geom.imgTop,
                  }}
                  transition={SPRING_MORPH}
                  stroke="#3b82f6"
                  strokeOpacity={activeHotspot === 'length' ? 0.8 : 0.32}
                  strokeWidth={1}
                  strokeDasharray="2 3"
                />
                <motion.line
                  initial={false}
                  x1={geom.torsoRight}
                  y1={geom.imgBottom}
                  x2={rightGuideX + 5}
                  y2={geom.imgBottom}
                  animate={{
                    x1: geom.torsoRight,
                    y1: geom.imgBottom,
                    x2: rightGuideX + 5,
                    y2: geom.imgBottom,
                  }}
                  transition={SPRING_MORPH}
                  stroke="#3b82f6"
                  strokeOpacity={activeHotspot === 'length' ? 0.8 : 0.32}
                  strokeWidth={1}
                  strokeDasharray="2 3"
                />
              </svg>

              {/* Floating Chest Width (W) Callout */}
              <motion.div
                animate={{
                  left: `${(JERSEY_CENTER_X / STAGE_W) * 100}%`,
                  top: `${(topGuideY / STAGE_H) * 100}%`,
                }}
                transition={SPRING_MORPH}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              >
                <div
                  data-testid="stage-chest-callout"
                  className={`font-mono text-[11px] font-medium px-2.5 py-0.5 rounded border whitespace-nowrap transition-colors ${
                    activeHotspot === 'chest'
                      ? 'bg-blue-600/90 border-blue-300 text-white shadow-[0_0_18px_rgba(59,130,246,0.5)]'
                      : 'bg-[#040b1a]/95 border-blue-400/35 text-blue-200'
                  }`}
                >
                  W <RollingNumber value={chestVal} suffix={unitSuffix} />
                </div>
              </motion.div>

              {/* Floating Height (H) Callout */}
              <motion.div
                animate={{
                  left: `${(rightGuideX / STAGE_W) * 100}%`,
                  top: `${((geom.imgBottom - 40) / STAGE_H) * 100}%`,
                }}
                transition={SPRING_MORPH}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              >
                <div
                  data-testid="stage-height-callout"
                  className={`font-mono text-[11px] font-medium px-2.5 py-0.5 rounded border whitespace-nowrap transition-colors ${
                    activeHotspot === 'length'
                      ? 'bg-blue-600/90 border-blue-300 text-white shadow-[0_0_18px_rgba(59,130,246,0.5)]'
                      : 'bg-[#040b1a]/95 border-blue-400/35 text-blue-200'
                  }`}
                >
                  H <RollingNumber value={lengthVal} suffix={unitSuffix} />
                </div>
              </motion.div>

                {/* Stage 1 Interactive Pulsing Measurement Hotspots */}
                <div className="pointer-events-none absolute inset-0 z-40">
                  {(['chest', 'length', 'collar'] as const).map((id) => {
                    const hs = hotspotCoords[id];
                    const isActive = activeHotspot === id;
                    return (
                      <motion.button
                        key={id}
                        ref={(el) => {
                          hotspotRefs.current[id] = el;
                        }}
                        type="button"
                        aria-label={`Inspect ${hs.label} measurement`}
                        aria-pressed={isActive}
                        data-testid={`hotspot-${id}`}
                        onMouseEnter={() => onHotspotChange(id)}
                        onMouseLeave={() => onHotspotChange(null)}
                        onFocus={() => onHotspotChange(id)}
                        onBlur={() => onHotspotChange(null)}
                        onClick={() => onHotspotToggle(id)}
                        animate={{
                          left: `${hs.leftPct}%`,
                          top: `${hs.topPct}%`,
                        }}
                        transition={SPRING_MORPH}
                        style={{ pointerEvents: 'auto' }}
                        className="group absolute -translate-x-1/2 -translate-y-1/2 z-40 flex h-8 w-8 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                      >
                        {!prefersReducedMotion && (
                          <span
                            aria-hidden="true"
                            className={`absolute h-6 w-6 rounded-full border transition-transform duration-300 ${
                              isActive
                                ? 'scale-125 border-blue-300 bg-blue-400/25'
                                : 'scale-100 border-blue-400/50 bg-blue-500/15 animate-ping'
                            }`}
                          />
                        )}
                        <span
                          className={`relative h-3 w-3 rounded-full border transition-all duration-200 ${
                            isActive
                              ? 'scale-125 bg-blue-300 border-white shadow-[0_0_14px_rgba(147,197,253,0.95)]'
                              : 'bg-blue-500 border-blue-200 group-hover:scale-125 group-hover:bg-blue-400'
                          }`}
                        />
                        <span
                          className={`pointer-events-none absolute ${hs.tooltipPos} px-2 py-0.5 rounded bg-[#030917]/95 border border-blue-400/30 font-mono text-[10px] text-blue-100 whitespace-nowrap transition-opacity duration-150 ${
                            isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {hs.label}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Interactive 3D Orbit Hint (Desktop) */}
          <div className="mt-1 hidden lg:inline-flex items-center gap-1.5 font-mono text-[10px] text-slate-400 uppercase tracking-[0.12em]">
            <MoveHorizontal className="w-3.5 h-3.5 text-blue-400" />
            <span>Drag jersey for 360° 3D inspection</span>
          </div>

          {inStage2 && isReserved && reservedBy && (
            <p className="mt-0.5 lg:mt-1 font-mono text-[10px] lg:text-[11px] text-amber-300/90 text-center">
              #{badgeNumber} is already held by {reservedBy}
            </p>
          )}
          {inStage2 && isOwnedByUser && (
            <p className="mt-0.5 lg:mt-1 font-mono text-[10px] lg:text-[11px] text-blue-200 text-center">
              #{badgeNumber} locked under your name
            </p>
          )}
        </div>

        {/* Floating Segmented View Switcher + Stage-Contextual Tools */}
        <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 pb-2 lg:pb-4 px-3 lg:px-4">
          <div className="inline-flex items-center gap-0.5 sm:gap-1 p-1 rounded-xl border border-blue-400/20 bg-[#030917]/90 backdrop-blur-md shadow-[0_12px_30px_rgba(2,8,23,0.75)]">
            {(['front', 'back'] as const).map((side) => {
              const isSelected = effectiveView === side;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => handleSelectViewSide(side)}
                  aria-pressed={isSelected}
                  className={`relative px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                    isSelected ? 'text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="viewSwitcherPill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-blue-600 shadow-[0_0_20px_rgba(37,99,235,0.45)]"
                    />
                  )}
                  <span className="relative z-10">
                    {side === 'front' ? 'Front View' : 'Back View'}
                  </span>
                </button>
              );
            })}

            <div className="h-5 w-px bg-blue-400/20 mx-1" aria-hidden="true" />

            <button
              type="button"
              onClick={handleResetClick}
              aria-label="Reset view and angle"
              title="Reset view"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white rounded-lg hover:bg-blue-950/60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Stage Footer Bar (Compact on phone Stage 2, full on lg+) */}
        <div
          className={`relative z-10 ${
            inStage2 ? 'flex' : 'hidden lg:flex'
          } flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 lg:py-3 rounded-b-2xl border-t border-blue-400/15 bg-[#040b1a]/80 font-mono text-[10.5px] lg:text-[11px] text-slate-400`}
        >
          {inStage2 ? (
            <>
              <span className="text-slate-200 tabular-nums whitespace-nowrap">
                Size {size}
                <span className="hidden sm:inline"> · Back Nameplate &amp; Number</span>
              </span>
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSheetOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-950/35 hover:bg-amber-900/45 px-2.5 py-1 text-[11px] text-amber-200 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Layers className="w-3 h-3" />
                  <span>4-View</span>
                </button>
                <button
                  type="button"
                  onClick={onChangeSize}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-400/30 bg-blue-950/50 hover:bg-blue-900/50 px-2.5 py-1 text-[11px] text-blue-200 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <ArrowUp className="w-3 h-3" />
                  <span>Change Size</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="text-blue-200/80">RAC NIBM • 2026 OFFICIAL KIT</span>
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-950/30 hover:bg-amber-900/45 px-2.5 py-1 text-[11px] text-amber-200 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Layers className="w-3 h-3" />
                <span>4-View Kit Sheet</span>
              </button>
            </>
          )}
        </div>
      </motion.section>

      {/* Official 4-Angle Spec Sheet Modal (Front / Back / Left Side / Right Side) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {sheetOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                role="dialog"
                aria-modal="true"
                aria-label="Official 4-angle jersey kit sheet"
                onClick={() => setSheetOpen(false)}
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
              >
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 12 }}
                  transition={{ duration: 0.22 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-4xl rounded-2xl border border-blue-400/25 bg-[#060f23] p-5 shadow-2xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
                >
                  <div className="flex items-center justify-between gap-4 pb-3 border-b border-blue-400/15">
                    <div>
                      <span className="font-mono text-[10px] tracking-[0.16em] text-amber-300 uppercase block">
                        Rotaract NIBM · Official Kit Design
                      </span>
                      <h3 className="text-base font-semibold text-white">
                        4-Angle Sleeve &amp; Seam Reference
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSheetOpen(false)}
                      aria-label="Close kit sheet"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-400/25 bg-[#040b1a] text-slate-300 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-blue-400/20 bg-[#040b1a]/80 p-4 flex flex-col items-center gap-2">
                      <img
                        src="/assets/jersey-left.png"
                        alt="Left side view showing RAC NIBM sleeve lettering"
                        className="h-60 object-contain"
                      />
                      <span className="font-mono text-[11px] tracking-[0.12em] text-amber-300 uppercase">
                        Left Sleeve · RAC NIBM Gold Piping
                      </span>
                    </div>
                    <div className="rounded-xl border border-blue-400/20 bg-[#040b1a]/80 p-4 flex flex-col items-center gap-2">
                      <img
                        src="/assets/jersey-right.png"
                        alt="Right side view showing gold panther sleeve emblem"
                        className="h-60 object-contain"
                      />
                      <span className="font-mono text-[11px] tracking-[0.12em] text-amber-300 uppercase">
                        Right Sleeve · Gold Panther Crest
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-blue-400/15 bg-white/95 p-3">
                    <img
                      src="/assets/aistudio/final_png_24f13e2a.png"
                      alt="Full 4-view official Rotaract NIBM jersey sheet"
                      className="w-full h-auto rounded-lg object-contain"
                    />
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
