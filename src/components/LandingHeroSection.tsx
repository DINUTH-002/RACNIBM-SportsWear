import { useCallback, useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { ArrowDown } from 'lucide-react';

interface LandingHeroSectionProps {
  onStartConfiguring: () => void;
}

interface VitrineSliceConfig {
  id: 'left' | 'center' | 'right';
  label: string;
  cropLeftPct: number;
  cropTopPct: number;
  cropWidthPct: number;
  cropHeightPct: number;
  stageLeftClass: string;
  stageTopClass: string;
  stageWidthClass: string;
  stageHeightClass: string;
  baseZ: number;
  hoverZ: number;
  baseRotateY: number;
  reflectionTint: string;
}

const HERO_IMAGE_SRC = '/assets/aistudio/Futuristic_Jersey_Showcase_in_Neon_Blue_0e6eb375.png';

const VITRINE_SLICES: readonly VitrineSliceConfig[] = [
  {
    id: 'left',
    label: 'Past Emerald Archive Vitrine',
    cropLeftPct: 8.8,
    cropTopPct: 19.5,
    cropWidthPct: 24.8,
    cropHeightPct: 68.0,
    stageLeftClass: 'left-[2%] sm:left-[5.5%]',
    stageTopClass: 'top-[19.5%]',
    stageWidthClass: 'w-[24.8%]',
    stageHeightClass: 'h-[68.0%]',
    baseZ: -20,
    hoverZ: 45,
    baseRotateY: 13,
    reflectionTint: 'bg-emerald-500/18',
  },
  {
    id: 'right',
    label: 'Past Crimson Archive Vitrine',
    cropLeftPct: 66.4,
    cropTopPct: 19.5,
    cropWidthPct: 24.8,
    cropHeightPct: 68.0,
    stageLeftClass: 'left-[73.2%] sm:left-[69.7%]',
    stageTopClass: 'top-[19.5%]',
    stageWidthClass: 'w-[24.8%]',
    stageHeightClass: 'h-[68.0%]',
    baseZ: -20,
    hoverZ: 45,
    baseRotateY: -13,
    reflectionTint: 'bg-rose-500/18',
  },
  {
    id: 'center',
    label: 'New 2026 Official Kit Center Vitrine',
    cropLeftPct: 33.4,
    cropTopPct: 6.5,
    cropWidthPct: 33.2,
    cropHeightPct: 87.0,
    stageLeftClass: 'left-[33.4%]',
    stageTopClass: 'top-[5.5%]',
    stageWidthClass: 'w-[33.2%]',
    stageHeightClass: 'h-[87.0%]',
    baseZ: 95,
    hoverZ: 128,
    baseRotateY: 0,
    reflectionTint: 'bg-blue-500/25',
  },
] as const;

export function LandingHeroSection({ onStartConfiguring }: LandingHeroSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLElement | null>(null);
  const [hoveredId, setHoveredId] = useState<VitrineSliceConfig['id'] | null>(null);
  const [imageError, setImageError] = useState(false);

  // Interactive 3D camera parallax & specular glass lighting
  const rawNx = useMotionValue(0);
  const rawNy = useMotionValue(0);
  const rawSpotX = useMotionValue(50);
  const rawSpotY = useMotionValue(36);

  const nx = useSpring(rawNx, { stiffness: 110, damping: 22, mass: 0.9 });
  const ny = useSpring(rawNy, { stiffness: 110, damping: 22, mass: 0.9 });
  const spotX = useSpring(rawSpotX, { stiffness: 130, damping: 24 });
  const spotY = useSpring(rawSpotY, { stiffness: 130, damping: 24 });

  const cameraRotateY = useTransform(nx, (v) => v * 7);
  const cameraRotateX = useTransform(ny, (v) => -v * 4);

  // Differential parallax shifts separating background, side vitrines, and center hero vitrine
  const bgX = useTransform(nx, (v) => -v * 10);
  const bgY = useTransform(ny, (v) => -v * 6);
  const sideShiftX = useTransform(nx, (v) => v * 11);
  const sideShiftY = useTransform(ny, (v) => v * 6);
  const centerShiftX = useTransform(nx, (v) => v * 24);
  const centerShiftY = useTransform(ny, (v) => v * 12);

  const volumetricSpot = useMotionTemplate`radial-gradient(640px circle at ${spotX}% ${spotY}%, rgba(56, 189, 248, 0.18), rgba(212, 175, 55, 0.06) 34%, rgba(37, 99, 235, 0.05) 54%, transparent 76%)`;

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (prefersReducedMotion || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const py = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      rawNx.set(px);
      rawNy.set(py);
      rawSpotX.set(50 + px * 24);
      rawSpotY.set(36 + py * 18);
    },
    [prefersReducedMotion, rawNx, rawNy, rawSpotX, rawSpotY],
  );

  const handlePointerLeave = useCallback(() => {
    rawNx.set(0);
    rawNy.set(0);
    rawSpotX.set(50);
    rawSpotY.set(36);
    setHoveredId(null);
  }, [rawNx, rawNy, rawSpotX, rawSpotY]);

  return (
    <section
      ref={stageRef}
      id="hero-showcase"
      aria-label="Official 2026 Jersey Showcase Hero"
      data-testid="landing-hero-section"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: '1500px' }}
      className="relative w-full min-h-[560px] lg:min-h-[calc(100vh-72px)] flex flex-col items-center justify-between gap-2 overflow-hidden bg-black pt-3 sm:pt-4 pb-8 sm:pb-10"
    >
      {/* 3D Studio Backdrop Room & Reflective Floor (-160px Depth Plane) */}
      <motion.div
        aria-hidden="true"
        style={
          prefersReducedMotion
            ? { transform: 'translateZ(-160px)' }
            : {
                x: bgX,
                y: bgY,
                rotateX: cameraRotateX,
                rotateY: cameraRotateY,
                transform: 'translateZ(-160px)',
                transformStyle: 'preserve-3d',
              }
        }
        className="pointer-events-none absolute inset-0 overflow-hidden will-change-transform"
      >
        {/* Pure black studio upper wall matching vitrine edges, blending into deep blueprint navy */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, #000000 0%, #000000 58%, #020816 84%, #030917 100%)',
          }}
        />

        {/* Continuous glossy studio floor reflection sampled softly from showcase */}
        {!imageError && (
          <img
            src={HERO_IMAGE_SRC}
            alt=""
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setImageError(true)}
            className="absolute inset-x-0 bottom-0 h-[44%] w-full object-cover object-bottom opacity-50 blur-xl"
            style={{
              maskImage: 'linear-gradient(to top, black 16%, transparent 88%)',
              WebkitMaskImage: 'linear-gradient(to top, black 16%, transparent 88%)',
            }}
          />
        )}

        {/* Ambient Center Pedestal Halo (Blue + Subtle Metallic Gold Accent) */}
        <div
          className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[540px] h-[380px] rounded-full blur-[110px] opacity-55"
          style={{
            background:
              'radial-gradient(circle, rgba(37,99,235,0.28) 0%, rgba(212,175,55,0.12) 45%, transparent 72%)',
          }}
        />

        {/* Dynamic Mouse-Tracked Ambient Reflection */}
        <motion.div style={{ background: volumetricSpot }} className="absolute inset-0" />
      </motion.div>

      {/* Separated 3-Vitrine 3D Spatial Stage with Responsive Height-Aware Scaling */}
      <div className="relative z-10 flex-1 w-full flex items-center justify-center overflow-hidden">
        {!imageError ? (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            style={
              prefersReducedMotion
                ? { transformStyle: 'preserve-3d' }
                : {
                    rotateX: cameraRotateX,
                    rotateY: cameraRotateY,
                    transformStyle: 'preserve-3d',
                  }
            }
            className="relative w-[560px] sm:w-[clamp(560px,min(92vw,calc((100svh-250px)*1.778)),1120px)] max-w-none aspect-[16/9] shrink-0 will-change-transform"
          >
            {VITRINE_SLICES.map((vitrine) => {
              const isCenter = vitrine.id === 'center';
              const isHovered = hoveredId === vitrine.id;
              const isDimmed = hoveredId !== null && hoveredId !== vitrine.id;
              const targetZ = isHovered ? vitrine.hoverZ : vitrine.baseZ;
              const shiftX = isCenter ? centerShiftX : sideShiftX;
              const shiftY = isCenter ? centerShiftY : sideShiftY;

              return (
                <motion.div
                  key={vitrine.id}
                  data-testid={`hero-vitrine-${vitrine.id}`}
                  onMouseEnter={() => setHoveredId(vitrine.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(vitrine.id)}
                  onBlur={() => setHoveredId(null)}
                  tabIndex={0}
                  aria-label={vitrine.label}
                  animate={
                    prefersReducedMotion
                      ? { z: vitrine.baseZ }
                      : {
                          z: targetZ,
                          rotateY: isHovered ? 0 : vitrine.baseRotateY,
                          scale: isHovered ? 1.035 : isCenter ? 1.02 : 0.98,
                          opacity: isDimmed ? 0.58 : isCenter || isHovered ? 1 : 0.82,
                        }
                  }
                  transition={{ type: 'spring', stiffness: 185, damping: 24 }}
                  style={
                    prefersReducedMotion
                      ? { transformStyle: 'preserve-3d' }
                      : {
                          x: shiftX,
                          y: shiftY,
                          transformStyle: 'preserve-3d',
                        }
                  }
                  className={`group absolute ${vitrine.stageLeftClass} ${vitrine.stageTopClass} ${vitrine.stageWidthClass} ${vitrine.stageHeightClass} will-change-transform cursor-pointer focus:outline-none`}
                >
                  {/* Soft Colored Studio Floor Glow Beneath Each Vitrine */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -bottom-3 left-1/2 -translate-x-1/2 w-[84%] h-14 rounded-full blur-2xl transition-opacity duration-300 ${
                      isHovered || isCenter ? 'opacity-100' : 'opacity-65'
                    } ${vitrine.reflectionTint}`}
                    style={{ transform: 'translateZ(-24px)' }}
                  />

                  {/* Subtle Gold Halo Behind Center 2026 Official Kit */}
                  {isCenter && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-[14%] rounded-full bg-amber-400/10 blur-3xl"
                      style={{ transform: 'translateZ(-16px)' }}
                    />
                  )}

                  {/* Rectangular Soft-Feathered Slice Preserving Crisp Glass Corners While Blending Mist Into Black */}
                  <div
                    className="relative w-full h-full overflow-hidden"
                    style={{
                      maskImage:
                        'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%), linear-gradient(to bottom, transparent 0%, black 8%, black 88%, transparent 100%)',
                      WebkitMaskImage:
                        'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%), linear-gradient(to bottom, transparent 0%, black 8%, black 88%, transparent 100%)',
                      maskComposite: 'intersect',
                      WebkitMaskComposite: 'source-in',
                    }}
                  >
                    <img
                      src={HERO_IMAGE_SRC}
                      alt={vitrine.label}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() => setImageError(true)}
                      className="pointer-events-none absolute max-w-none max-h-none select-none"
                      style={{
                        width: `${(100 / vitrine.cropWidthPct) * 100}%`,
                        height: `${(100 / vitrine.cropHeightPct) * 100}%`,
                        left: `${-(vitrine.cropLeftPct / vitrine.cropWidthPct) * 100}%`,
                        top: `${-(vitrine.cropTopPct / vitrine.cropHeightPct) * 100}%`,
                      }}
                    />

                    {isCenter && !prefersReducedMotion && (
                      <motion.div
                        animate={{ x: ['-130%', '230%'] }}
                        transition={{
                          duration: 5.0,
                          repeat: Infinity,
                          repeatDelay: 2.4,
                          ease: 'easeInOut',
                        }}
                        className="pointer-events-none absolute inset-y-0 w-24 -skew-x-12 opacity-25"
                        style={{
                          background:
                            'linear-gradient(90deg, transparent 0%, rgba(253, 230, 138, 0.38) 40%, rgba(186, 230, 253, 0.45) 65%, transparent 100%)',
                        }}
                      />
                    )}
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        ) : (
          <div className="h-[340px] w-full flex items-center justify-center">
            <img
              src="/assets/jersey-front.png"
              alt="Rotaract NIBM 2026 Official Jersey"
              className="max-h-[320px] object-contain"
            />
          </div>
        )}
      </div>

      {/* Seamless Bottom Transition Into Page Gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-52 bg-gradient-to-t from-[#030917] via-[#030917]/88 to-transparent"
      />

      {/* Crisp Blueprint Horizon Rule */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-px bg-gradient-to-r from-transparent via-blue-400/25 to-transparent"
      />

      {/* Minimal Centered Title & Blue CTA Button */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-20 w-full max-w-2xl mx-auto px-4 -mt-3 sm:-mt-4 text-center flex flex-col items-center gap-4"
      >
        <h1
          className="font-display font-extrabold tracking-tight text-white leading-[0.98] drop-shadow-[0_8px_28px_rgba(2,6,23,0.95)]"
          style={{
            fontSize: 'clamp(2.35rem, 4.6vw, 3.85rem)',
            textWrap: 'balance',
          }}
        >
          The{' '}
          <span
            style={{
              backgroundImage:
                'linear-gradient(165deg, #f8e18e 0%, #d4af37 50%, #b0871c 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            2026
          </span>{' '}
          Official Kit
        </h1>

        <motion.button
          type="button"
          data-testid="hero-start-btn"
          whileHover={prefersReducedMotion ? undefined : { y: -2 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
          onClick={onStartConfiguring}
          className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#1d4ed8] hover:from-[#3b82f6] hover:to-[#2563eb] border border-blue-300/25 px-8 py-3.5 text-sm font-semibold text-white shadow-[0_16px_40px_-8px_rgba(37,99,235,0.85)] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
        >
          <span>Select Size &amp; Customize</span>
          <ArrowDown className="w-4 h-4" />
        </motion.button>
      </motion.div>
    </section>
  );
}
