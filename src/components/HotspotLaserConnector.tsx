import { useEffect, useState } from 'react';
import { HotspotId } from '../utils/sizing';

interface HotspotLaserConnectorProps {
  activeHotspot: HotspotId | null;
  hotspotRefs: React.MutableRefObject<Record<HotspotId, HTMLButtonElement | null>>;
  measurementRefs: React.MutableRefObject<Record<HotspotId, HTMLDivElement | null>>;
  sizeKey: string;
}

interface LineCoords {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function HotspotLaserConnector({
  activeHotspot,
  hotspotRefs,
  measurementRefs,
  sizeKey,
}: HotspotLaserConnectorProps) {
  const [coords, setCoords] = useState<LineCoords | null>(null);

  useEffect(() => {
    if (!activeHotspot) {
      setCoords(null);
      return;
    }

    const updateCoords = () => {
      const startEl = hotspotRefs.current[activeHotspot];
      const endEl = measurementRefs.current[activeHotspot];
      if (!startEl || !endEl) {
        setCoords(null);
        return;
      }
      const startRect = startEl.getBoundingClientRect();
      const endRect = endEl.getBoundingClientRect();

      // Only show cross-panel connector when laid out side-by-side (desktop)
      if (endRect.left <= startRect.right + 12) {
        setCoords(null);
        return;
      }

      setCoords({
        x1: startRect.left + startRect.width / 2,
        y1: startRect.top + startRect.height / 2,
        x2: endRect.left,
        y2: endRect.top + endRect.height / 2,
      });
    };

    updateCoords();
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', updateCoords, { passive: true });
    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords);
    };
  }, [activeHotspot, hotspotRefs, measurementRefs, sizeKey]);

  if (!coords) return null;

  const midX = coords.x1 + (coords.x2 - coords.x1) * 0.55;
  const pathData = `M ${coords.x1} ${coords.y1} C ${midX} ${coords.y1}, ${midX} ${coords.y2}, ${coords.x2} ${coords.y2}`;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 h-full w-full"
    >
      <defs>
        <linearGradient id="hotspotBeamGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#3b82f6" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <path
        d={pathData}
        fill="none"
        stroke="rgba(59, 130, 246, 0.25)"
        strokeWidth={6}
        strokeLinecap="round"
      />
      <path
        d={pathData}
        fill="none"
        stroke="url(#hotspotBeamGrad)"
        strokeWidth={1.75}
        strokeDasharray="6 4"
        strokeLinecap="round"
      />
      <circle cx={coords.x1} cy={coords.y1} r={4} fill="#93c5fd" />
      <circle cx={coords.x2} cy={coords.y2} r={4} fill="#60a5fa" />
    </svg>
  );
}
