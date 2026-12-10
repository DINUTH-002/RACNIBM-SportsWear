import { MotionValue, motion, useReducedMotion, useTransform } from 'motion/react';
import { computeBackdropOpacity, computeCenterEnvelope } from '../utils/choreography';

interface CenterStageBackdropProps {
  enabled: boolean;
  smoothProgress: MotionValue<number>;
  spinDeg: MotionValue<number>;
}

export function CenterStageBackdrop({
  enabled,
  smoothProgress,
  spinDeg,
}: CenterStageBackdropProps) {
  const prefersReducedMotion = useReducedMotion();

  // C2-continuous smooth fade & gentle ring breathe (no heavy full-screen CSS blur passes)
  const backdropOpacity = useTransform(smoothProgress, computeBackdropOpacity);
  const ringScale = useTransform(
    smoothProgress,
    (p) => 0.78 + 0.28 * computeCenterEnvelope(p),
  );
  const outerRingRotate = useTransform(spinDeg, (d) => d * 0.35);
  const innerRingRotate = useTransform(spinDeg, (d) => -d * 0.55);
  const beamShift = useTransform(smoothProgress, (p) => `${(p - 0.5) * 26}%`);

  if (!enabled || prefersReducedMotion) {
    return null;
  }

  return (
    <motion.div
      aria-hidden="true"
      data-testid="center-stage-backdrop"
      style={{ opacity: backdropOpacity }}
      className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center overflow-hidden will-change-[opacity]"
    >
      {/* Rich studio focus vignette without expensive per-frame backdrop-blur */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(640px circle at 50% 50%, rgba(19, 49, 118, 0.48) 0%, rgba(6, 17, 42, 0.85) 45%, rgba(2, 6, 18, 0.94) 80%)',
        }}
      />

      {/* Sweeping diagonal volumetric light shafts using soft pre-faded gradients */}
      <motion.div
        style={{ x: beamShift }}
        className="absolute inset-0 flex items-center justify-center will-change-transform"
      >
        <div
          className="h-[140vh] w-80 -rotate-[26deg]"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(59, 130, 246, 0.12) 44%, rgba(212, 175, 55, 0.08) 54%, transparent 100%)',
            maskImage:
              'linear-gradient(180deg, transparent 0%, black 30%, black 70%, transparent 100%)',
          }}
        />
        <div
          className="h-[140vh] w-56 rotate-[24deg] ml-16"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(96, 165, 250, 0.09) 50%, transparent 100%)',
            maskImage:
              'linear-gradient(180deg, transparent 0%, black 32%, black 68%, transparent 100%)',
          }}
        />
      </motion.div>

      {/* Center Volumetric Cobalt + Gold Aura & Counter-Rotating Orbital Rings */}
      <motion.div
        style={{ scale: ringScale }}
        className="relative flex items-center justify-center w-[340px] h-[340px] sm:w-[620px] sm:h-[620px] will-change-transform"
      >
        <div
          className="absolute inset-6 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(37, 99, 235, 0.34) 0%, rgba(212, 175, 55, 0.14) 38%, rgba(37, 99, 235, 0.04) 60%, transparent 74%)',
          }}
        />

        {/* Outer Blueprint Dashed Degree Ring */}
        <motion.svg
          viewBox="0 0 400 400"
          style={{ rotate: outerRingRotate }}
          className="absolute inset-0 w-full h-full will-change-transform"
        >
          <circle
            cx="200"
            cy="200"
            r="192"
            fill="none"
            stroke="rgba(96, 165, 250, 0.28)"
            strokeWidth="1"
            strokeDasharray="6 8"
          />
          <circle
            cx="200"
            cy="200"
            r="176"
            fill="none"
            stroke="rgba(59, 130, 246, 0.2)"
            strokeWidth="1.25"
            strokeDasharray="48 26 12 26"
          />
          {[0, 90, 180, 270].map((deg) => (
            <line
              key={deg}
              x1="200"
              y1="4"
              x2="200"
              y2="16"
              stroke="rgba(147, 197, 253, 0.65)"
              strokeWidth="1.5"
              transform={`rotate(${deg} 200 200)`}
            />
          ))}
        </motion.svg>

        {/* Inner Counter-Rotating Gold & Cobalt Orbital Arc */}
        <motion.svg
          viewBox="0 0 400 400"
          style={{ rotate: innerRingRotate }}
          className="absolute inset-[13%] w-[74%] h-[74%] will-change-transform"
        >
          <circle
            cx="200"
            cy="200"
            r="186"
            fill="none"
            stroke="rgba(212, 175, 55, 0.34)"
            strokeWidth="1.25"
            strokeDasharray="72 44 18 44"
          />
          <circle
            cx="200"
            cy="200"
            r="164"
            fill="none"
            stroke="rgba(96, 165, 250, 0.22)"
            strokeWidth="1"
          />
          {[45, 135, 225, 315].map((deg) => (
            <circle
              key={deg}
              cx="200"
              cy="14"
              r="3"
              fill="#facc15"
              fillOpacity="0.82"
              transform={`rotate(${deg} 200 200)`}
            />
          ))}
        </motion.svg>
      </motion.div>

      {/* Bottom Center-Screen Showcase Caption */}
      <div className="absolute bottom-7 inset-x-0 flex justify-center px-4">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-blue-400/25 bg-[#040b1a]/90 px-4 py-1.5 font-mono text-[10px] sm:text-[11px] tracking-[0.16em] text-blue-200/90 uppercase shadow-xl">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
          <span>360° Kit Showcase · Scrolling to Squad Registry</span>
        </div>
      </div>
    </motion.div>
  );
}
