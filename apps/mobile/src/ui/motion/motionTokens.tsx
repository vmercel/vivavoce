import React from 'react';
import { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import type { MotionAccent, MotionNodeIcon } from '@vivavo/shared';

export interface MotionColorToken {
  stroke: string;
  fill: string;
  glow: string;
  text: string;
  badgeBg: string;
}

export const MOTION_PALETTE: Record<MotionAccent, MotionColorToken> = {
  emerald: {
    stroke: '#34D399',
    fill: 'rgba(16, 185, 129, 0.16)',
    glow: 'rgba(52, 211, 153, 0.34)',
    text: '#4ADE80',
    badgeBg: 'rgba(16, 185, 129, 0.24)',
  },
  amber: {
    stroke: '#F59E0B',
    fill: 'rgba(245, 158, 11, 0.16)',
    glow: 'rgba(251, 191, 36, 0.34)',
    text: '#FBBF24',
    badgeBg: 'rgba(245, 158, 11, 0.24)',
  },
  cyan: {
    stroke: '#06E5C3',
    fill: 'rgba(6, 229, 195, 0.15)',
    glow: 'rgba(6, 229, 195, 0.34)',
    text: '#22D3EE',
    badgeBg: 'rgba(6, 229, 195, 0.22)',
  },
  rose: {
    stroke: '#FB7185',
    fill: 'rgba(244, 63, 94, 0.16)',
    glow: 'rgba(251, 113, 133, 0.36)',
    text: '#FB7185',
    badgeBg: 'rgba(244, 63, 94, 0.26)',
  },
  sky: {
    stroke: '#38BDF8',
    fill: 'rgba(56, 189, 248, 0.15)',
    glow: 'rgba(56, 189, 248, 0.32)',
    text: '#60A5FA',
    badgeBg: 'rgba(56, 189, 248, 0.22)',
  },
  violet: {
    stroke: '#A78BFA',
    fill: 'rgba(139, 92, 246, 0.17)',
    glow: 'rgba(167, 139, 250, 0.34)',
    text: '#C084FC',
    badgeBg: 'rgba(139, 92, 246, 0.24)',
  },
};

export function getMotionColor(accent?: MotionAccent): MotionColorToken {
  return MOTION_PALETTE[accent ?? 'cyan'] ?? MOTION_PALETTE.cyan;
}

/**
 * Crisp 24x24 vector icon glyphs drawn directly in SVG coordinate space
 * centered at (cx, cy) with scale `s` — mirrors the clean line-art icons
 * in Curious Stack explainers with zero bitmap blurriness.
 */
export function MotionSvgIcon({
  icon,
  cx,
  cy,
  color,
  size = 18,
}: {
  icon: MotionNodeIcon;
  cx: number;
  cy: number;
  color: string;
  size?: number;
}) {
  const scale = size / 24;
  const tx = cx - 12 * scale;
  const ty = cy - 12 * scale;
  const sw = 1.9;

  return (
    <G transform={`translate(${tx}, ${ty}) scale(${scale})`}>
      {icon === 'globe' ? (
        <>
          <Circle cx={12} cy={12} r={9} fill="none" stroke={color} strokeWidth={sw} />
          <Line x1={3} y1={12} x2={21} y2={12} stroke={color} strokeWidth={sw - 0.3} />
          <Path d="M12 3 C15 6 15 18 12 21 C9 18 9 6 12 3 Z" fill="none" stroke={color} strokeWidth={sw - 0.3} />
        </>
      ) : icon === 'chat' ? (
        <>
          <Path d="M4 5 H20 V16 H10 L5 20 V16 H4 Z" fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
          <Circle cx={9} cy={10.5} r={1.1} fill={color} />
          <Circle cx={12} cy={10.5} r={1.1} fill={color} />
          <Circle cx={15} cy={10.5} r={1.1} fill={color} />
        </>
      ) : icon === 'mail' ? (
        <>
          <Rect x={3} y={5} width={18} height={14} rx={2.5} fill="none" stroke={color} strokeWidth={sw} />
          <Path d="M4 7 L12 13 L20 7" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
        </>
      ) : icon === 'server' ? (
        <>
          <Rect x={3} y={4} width={18} height={7} rx={2} fill="none" stroke={color} strokeWidth={sw} />
          <Rect x={3} y={13} width={18} height={7} rx={2} fill="none" stroke={color} strokeWidth={sw} />
          <Circle cx={7.5} cy={7.5} r={1.1} fill={color} />
          <Circle cx={7.5} cy={16.5} r={1.1} fill={color} />
          <Line x1={12} y1={7.5} x2={17.5} y2={7.5} stroke={color} strokeWidth={sw - 0.3} strokeLinecap="round" />
          <Line x1={12} y1={16.5} x2={17.5} y2={16.5} stroke={color} strokeWidth={sw - 0.3} strokeLinecap="round" />
        </>
      ) : icon === 'db' ? (
        <>
          <Path d="M5 6 C5 4 19 4 19 6 C19 8 5 8 5 6 Z" fill="none" stroke={color} strokeWidth={sw} />
          <Path d="M5 6 V18 C5 20 19 20 19 18 V6" fill="none" stroke={color} strokeWidth={sw} />
          <Path d="M5 12 C5 14 19 14 19 12" fill="none" stroke={color} strokeWidth={sw - 0.3} />
        </>
      ) : icon === 'cache' || icon === 'bolt' ? (
        <Polygon points="13,2 5,13 11,13 10,22 19,10 13,10" fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
      ) : icon === 'shield' ? (
        <Path d="M12 3 L19 6 V12 C19 16.5 16 19.5 12 21 C8 19.5 5 16.5 5 12 V6 Z" fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
      ) : icon === 'lock' ? (
        <>
          <Rect x={5} y={11} width={14} height={10} rx={2.5} fill="none" stroke={color} strokeWidth={sw} />
          <Path d="M8 11 V8 C8 5.5 16 5.5 16 8 V11" fill="none" stroke={color} strokeWidth={sw} />
          <Circle cx={12} cy={16} r={1.4} fill={color} />
        </>
      ) : icon === 'brain' || icon === 'spark' ? (
        <>
          <Circle cx={8} cy={8} r={2.2} fill="none" stroke={color} strokeWidth={sw} />
          <Circle cx={16} cy={8} r={2.2} fill="none" stroke={color} strokeWidth={sw} />
          <Circle cx={12} cy={16} r={2.4} fill="none" stroke={color} strokeWidth={sw} />
          <Line x1={9.8} y1={9.4} x2={11.1} y2={13.8} stroke={color} strokeWidth={sw - 0.3} />
          <Line x1={14.2} y1={9.4} x2={12.9} y2={13.8} stroke={color} strokeWidth={sw - 0.3} />
          <Line x1={10.2} y1={8} x2={13.8} y2={8} stroke={color} strokeWidth={sw - 0.3} />
        </>
      ) : icon === 'cpu' || icon === 'gpu' ? (
        <>
          <Rect x={6} y={6} width={12} height={12} rx={2} fill="none" stroke={color} strokeWidth={sw} />
          <Rect x={9.5} y={9.5} width={5} height={5} rx={1} fill={color} opacity={0.6} />
          <Line x1={9} y1={3} x2={9} y2={6} stroke={color} strokeWidth={sw - 0.3} />
          <Line x1={15} y1={3} x2={15} y2={6} stroke={color} strokeWidth={sw - 0.3} />
          <Line x1={9} y1={18} x2={9} y2={21} stroke={color} strokeWidth={sw - 0.3} />
          <Line x1={15} y1={18} x2={15} y2={21} stroke={color} strokeWidth={sw - 0.3} />
          <Line x1={3} y1={9} x2={6} y2={9} stroke={color} strokeWidth={sw - 0.3} />
          <Line x1={3} y1={15} x2={6} y2={15} stroke={color} strokeWidth={sw - 0.3} />
          <Line x1={18} y1={9} x2={21} y2={9} stroke={color} strokeWidth={sw - 0.3} />
          <Line x1={18} y1={15} x2={21} y2={15} stroke={color} strokeWidth={sw - 0.3} />
        </>
      ) : icon === 'code' || icon === 'terminal' ? (
        <>
          <Path d="M8 7 L3 12 L8 17" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M16 7 L21 12 L16 17" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
          <Line x1={13.5} y1={5.5} x2={10.5} y2={18.5} stroke={color} strokeWidth={sw - 0.2} strokeLinecap="round" />
        </>
      ) : icon === 'file' ? (
        <>
          <Path d="M6 3 H14 L19 8 V21 H6 Z" fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
          <Line x1={9} y1={12} x2={16} y2={12} stroke={color} strokeWidth={sw - 0.4} strokeLinecap="round" />
          <Line x1={9} y1={16} x2={14} y2={16} stroke={color} strokeWidth={sw - 0.4} strokeLinecap="round" />
        </>
      ) : icon === 'user' ? (
        <>
          <Circle cx={12} cy={8} r={3.6} fill="none" stroke={color} strokeWidth={sw} />
          <Path d="M5 20 C5 15.5 19 15.5 19 20" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
        </>
      ) : icon === 'layers' ? (
        <>
          <Polygon points="12,3 21,8 12,13 3,8" fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
          <Path d="M3 12.5 L12 17.5 L21 12.5" fill="none" stroke={color} strokeWidth={sw - 0.2} strokeLinejoin="round" />
          <Path d="M3 16.5 L12 21.5 L21 16.5" fill="none" stroke={color} strokeWidth={sw - 0.3} strokeLinejoin="round" />
        </>
      ) : icon === 'filter' ? (
        <Path d="M3 5 H21 L14 13 V20 L10 18 V13 Z" fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
      ) : icon === 'queue' ? (
        <>
          <Rect x={3} y={6} width={4.5} height={12} rx={1.2} fill="none" stroke={color} strokeWidth={sw - 0.2} />
          <Rect x={9.8} y={6} width={4.5} height={12} rx={1.2} fill="none" stroke={color} strokeWidth={sw - 0.2} />
          <Rect x={16.5} y={6} width={4.5} height={12} rx={1.2} fill="none" stroke={color} strokeWidth={sw - 0.2} />
        </>
      ) : icon === 'branch' ? (
        <>
          <Circle cx={6} cy={6} r={2.2} fill="none" stroke={color} strokeWidth={sw} />
          <Circle cx={18} cy={8} r={2.2} fill="none" stroke={color} strokeWidth={sw} />
          <Circle cx={6} cy={18} r={2.2} fill="none" stroke={color} strokeWidth={sw} />
          <Line x1={6} y1={8.2} x2={6} y2={15.8} stroke={color} strokeWidth={sw - 0.2} />
          <Path d="M6 12 C12 12 18 12 18 10.2" fill="none" stroke={color} strokeWidth={sw - 0.2} />
        </>
      ) : icon === 'chart' ? (
        <>
          <Path d="M4 19 V5 M4 19 H20" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
          <Path d="M6 16 L10.5 11 L14 13.5 L19 7" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : icon === 'key' ? (
        <>
          <Circle cx={8} cy={12} r={3.8} fill="none" stroke={color} strokeWidth={sw} />
          <Path d="M11.8 12 H20 M17 12 V15.5 M20 12 V15" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
        </>
      ) : (
        <>
          <Circle cx={12} cy={12} r={8.5} fill="none" stroke={color} strokeWidth={sw} />
          <Path d="M12 7 V12 L15.5 14" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
        </>
      )}
    </G>
  );
}

/**
 * Dramatic Curious-Stack overlay badges (red surveillance eye, green padlock shield,
 * nearby eavesdropper radar, alert triangle, check seal).
 */
export function MotionOverlayGlyph({
  type,
  cx,
  cy,
  color,
}: {
  type: 'eye' | 'lock' | 'alert' | 'check' | 'eavesdropper' | 'shield' | 'bolt';
  cx: number;
  cy: number;
  color: string;
}) {
  if (type === 'eye') {
    return (
      <G>
        <Circle cx={cx} cy={cy} r={16} fill="#090D16" stroke={color} strokeWidth={1.6} opacity={0.96} />
        <Path
          d={`M${cx - 11} ${cy} Q${cx} ${cy - 8.5} ${cx + 11} ${cy} Q${cx} ${cy + 8.5} ${cx - 11} ${cy} Z`}
          fill="none"
          stroke={color}
          strokeWidth={1.8}
        />
        <Circle cx={cx} cy={cy} r={3.2} fill={color} />
      </G>
    );
  }
  if (type === 'lock' || type === 'shield') {
    return (
      <G>
        <Circle cx={cx} cy={cy} r={16} fill="#071813" stroke={color} strokeWidth={1.8} opacity={0.96} />
        <Rect x={cx - 6.5} y={cy - 1} width={13} height={9.5} rx={2.2} fill="none" stroke={color} strokeWidth={1.8} />
        <Path
          d={`M${cx - 4} ${cy - 1} V${cy - 5} C${cx - 4} ${cy - 9} ${cx + 4} ${cy - 9} ${cx + 4} ${cy - 5} V${cy - 1}`}
          fill="none"
          stroke={color}
          strokeWidth={1.8}
        />
        <Circle cx={cx} cy={cy + 3.6} r={1.4} fill={color} />
      </G>
    );
  }
  if (type === 'eavesdropper') {
    return (
      <G>
        <Circle cx={cx} cy={cy} r={17} fill="#1A0B10" stroke={color} strokeWidth={1.5} opacity={0.95} />
        <Path d={`M${cx - 7} ${cy - 6} Q${cx} ${cy - 11} ${cx + 7} ${cy - 6}`} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
        <Path d={`M${cx - 4.5} ${cy - 3} Q${cx} ${cy - 6.5} ${cx + 4.5} ${cy - 3}`} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
        <Circle cx={cx} cy={cy + 2} r={3} fill="none" stroke={color} strokeWidth={1.6} />
        <Path d={`M${cx - 6} ${cy + 10} C${cx - 6} ${cy + 6.5} ${cx + 6} ${cy + 6.5} ${cx + 6} ${cy + 10}`} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      </G>
    );
  }
  if (type === 'check') {
    return (
      <G>
        <Circle cx={cx} cy={cy} r={14} fill="#071A14" stroke={color} strokeWidth={1.8} />
        <Path d={`M${cx - 5.5} ${cy + 0.5} L${cx - 1.5} ${cy + 4.5} L${cx + 6} ${cy - 4}`} fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    );
  }
  if (type === 'bolt') {
    return (
      <G>
        <Circle cx={cx} cy={cy} r={14} fill="#161108" stroke={color} strokeWidth={1.7} />
        <Polygon
          points={`${cx + 1},${cy - 7} ${cx - 5},${cy + 1} ${cx},${cy + 1} ${cx - 1},${cy + 7} ${cx + 5},${cy - 1} ${cx},${cy - 1}`}
          fill={color}
        />
      </G>
    );
  }
  return (
    <G>
      <Circle cx={cx} cy={cy} r={14} fill="#1C0C11" stroke={color} strokeWidth={1.8} />
      <Line x1={cx} y1={cy - 5} x2={cx} y2={cy + 1.5} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
      <Circle cx={cx} cy={cy + 5} r={1.4} fill={color} />
    </G>
  );
}
