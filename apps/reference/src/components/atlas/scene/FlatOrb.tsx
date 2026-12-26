import { useId } from 'react';

/** Layered SVG orb used by the flat maps when WebGL is unavailable. */
export default function FlatOrb({
  x,
  y,
  radius,
  color,
  dimmed = false,
  selected = false,
}: {
  x: number;
  y: number;
  radius: number;
  color: string;
  dimmed?: boolean;
  selected?: boolean;
}) {
  const rawId = useId().replace(/:/g, '');
  const fillId = `orb-fill-${rawId}`;
  const opacity = dimmed ? 0.18 : 1;
  return (
    <g opacity={opacity} pointerEvents="none">
      <defs>
        <radialGradient id={fillId} cx="34%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.72" />
          <stop offset="28%" stopColor={color} stopOpacity="1" />
          <stop offset="100%" stopColor={color} stopOpacity="0.78" />
        </radialGradient>
      </defs>
      <circle cx={x} cy={y} r={radius * 1.7} fill={color} opacity={0.14} />
      <circle cx={x} cy={y} r={radius} fill={`url(#${fillId})`} />
      <circle
        cx={x}
        cy={y}
        r={radius * 0.92}
        fill="none"
        stroke="#ffffff"
        strokeWidth={Math.max(0.6, radius * 0.08)}
        opacity={0.28}
      />
      <circle
        cx={x - radius * 0.28}
        cy={y - radius * 0.32}
        r={radius * 0.2}
        fill="#ffffff"
        opacity={0.7}
      />
      {selected && (
        <>
          <circle
            cx={x}
            cy={y}
            r={radius * 1.42}
            fill="none"
            stroke={color}
            strokeWidth={1.4}
            opacity={0.95}
          />
          <circle
            cx={x}
            cy={y}
            r={radius * 1.62}
            fill="none"
            stroke="#f7f4ee"
            strokeWidth={0.8}
            opacity={0.55}
          />
        </>
      )}
    </g>
  );
}
