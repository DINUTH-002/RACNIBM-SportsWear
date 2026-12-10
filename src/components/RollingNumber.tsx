import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';

interface RollingNumberProps {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

export function RollingNumber({
  value,
  decimals = 1,
  suffix = '',
  prefix = '',
  className = '',
}: RollingNumberProps) {
  const prefersReducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    if (prefersReducedMotion) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const from = currentRef.current;
    const controls = animate(from, value, {
      duration: 0.48,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        currentRef.current = latest;
        setDisplayValue(latest);
      },
      onComplete: () => {
        currentRef.current = value;
        setDisplayValue(value);
      },
    });

    return () => controls.stop();
  }, [value, prefersReducedMotion]);

  const rounded = Math.round(displayValue * Math.pow(10, decimals)) / Math.pow(10, decimals);
  const formatted = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(decimals);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
