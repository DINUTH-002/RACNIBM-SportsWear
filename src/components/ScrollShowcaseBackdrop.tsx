import { MotionValue, motion, useReducedMotion, useSpring, useTransform } from 'motion/react';

interface ScrollShowcaseBackdropProps {
  scrollProgress: MotionValue<number>;
  angleLabel: string;
  spinAngleDeg: number;
  isDesktop: boolean;
}

export function ScrollShowcaseBackdrop({
  scrollProgress,
  angleLabel,
  spinAngleDeg,
  isDesktop,
}: ScrollShowcaseBackdropProps) {
  const prefersReducedMotion = useReducedMotion();

  const smoothProgress = useSpring(scrollProgress, {
    stiffness: 110,
    damping: 24,
    mass: 0.6,
  });

  // Backdrop fades in smoothly as jersey lifts to center-screen, fades out cleanly before Stage 2 locks
  const backdropOpacity = useTransform(
    smoothProgress,
    [0.04, 0.18, 0.78, 0.93],
    [0, 1, 1, 0],
  );

  const ringOuterRotate = useTransform(smoothProgress, [0, 1], [-25, 165]);
  const ringInnerRotate = useTransform(smoothProgress, [0, 1], [35, -195]);
  const ringScale = useTransform(smoothProgress, [0.04, 0.28, 0.54, 0.82, 0.94], [0.72, 1.04, 1.08, 1.0, 0.76]);
  const flareScale = useTransform(smoothProgress, [0.05, 0.5, 0.94], [0.7, 1.2, 0.75]);

  if (!isDesktop || prefersReducedMotion) {
    return null;
  }

  return (
    <motion.div
      aria-hidden="true"
      data-testid="scroll-showcase-backdrop"
      style={{ opacity: backdropOpacity }}
      className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center overflow-hidden"
    >
      {/* Deep Obsidian Radial Veil & Subtle Blur */}
      <div
        className="absolute inset-0 backdrop-blur-[7px]"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(11, 30, 74, 0.52) 0%, rgba(3, 9, 23, 0.86) 54%, rgba(2, 5, 14, 0.96) 100%)',
        }}
      />

      {/* Animated Volumetric Cobalt + Gold Aura Behind Centered Jersey */}
      <motion.div
        style={{ scale: flareScale }}
        className="absolute h-[580px] w-[580px] rounded-full"
      >
        <div
          className="absolute inset-0 rounded-full blur-[95px]"
          style={{
            background:
              'radial-gradient(circle, rgba(37, 99, 235, 0.42) 0%, rgba(212, 175, 55, 0.16) 42%, transparent 72%)',
          }}
        />
      </motion.div>

      {/* Subtle Expanding Blueprint Grid Pulse */}
      <motion.div
        style={{ scale: ringScale }}
        className="absolute h-[660px] w-[660px] rounded-full border border-blue-400/10 blueprint-stage-grid opacity-55 [mask-image:radial-gradient(circle,black_38%,transparent_72%)]"
      />

      {/* Outer Rotating Orbital Ring (Cobalt + Metallic Gold Arcs) */}
      <motion.svg
        viewBox="0 0 600 600"
        style={{ rotate: ringOuterRotate, scale: ringScale }}
        className="absolute h-[580px] w-[580px] max-h-[82vh] max-w-[82vw]"
      >
        <defs>
          <linearGradient id="orbitalGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f7de88" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#d4af37" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.7" />
          </linearGradient>
        </defs>
        <circle
          cx="300"
          cy="300"
          r="276"
          fill="none"
          stroke="url(#orbitalGoldGrad)"
          strokeWidth="1.25"
          strokeDasharray="88 28 18 28"
        />
        <circle
          cx="300"
          cy="300"
          r="254"
          fill="none"
          stroke="rgba(96, 165, 250, 0.25)"
          strokeWidth="1"
          strokeDasharray="4 10"
        />
        {/* Cardinal Gold Tick Markers */}
        {[0, 90, 180, 270].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 300 300)`}>
            <line
              x1="300"
              y1="14"
              x2="300"
              y2="30"
              stroke="#eab308"
              strokeOpacity="0.75"
              strokeWidth="2"
            />
            <circle cx="300" cy="46" r="2.5" fill="#60a5fa" fillOpacity="0.85" />
          </g>
        ))}
      </motion.svg>

      {/* Counter-Rotating Inner Telemetry Ring */}
      <motion.svg
        viewBox="0 0 500 500"
        style={{ rotate: ringInnerRotate, scale: ringScale }}
        className="absolute h-[450px] w-[450px] max-h-[68vh] max-w-[68vw]"
      >
        <circle
          cx="250"
          cy="250"
          r="214"
          fill="none"
          stroke="rgba(212, 175, 55, 0.36)"
          strokeWidth="1.2"
          strokeDasharray="42 22 8 22"
        />
        <circle
          cx="250"
          cy="250"
          r="192"
          fill="none"
          stroke="rgba(59, 130, 246, 0.28)"
          strokeWidth="1"
          strokeDasharray="2 8"
        />
      </motion.svg>

      {/* Bottom Center Floating HUD Telemetry Readout */}
      <div className="absolute bottom-7 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-full border border-amber-400/35 bg-[#040b1a]/90 px-4 py-1.5 shadow-[0_12px_36px_rgba(2,8,23,0.85)]">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
        <span className="font-mono text-[11px] tracking-[0.16em] text-blue-100 uppercase whitespace-nowrap">
          ROTARACT NIBM • 360° KIT SHOWCASE
        </span>
        <span className="h-3 w-px bg-blue-400/25" />
        <span className="font-mono text-[11px] font-semibold tracking-[0.12em] text-amber-300 uppercase whitespace-nowrap tabular-nums">
          {angleLabel} · {Math.min(540, Math.max(0, spinAngleDeg))}°
        </span>
      </div>
    </motion.div>
  );
}
