import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Maximize2, Sparkles } from 'lucide-react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Marker,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import type { VisualSceneDiagram } from '@vivavo/shared';
import { FONTS, RADII, useTheme } from '../../core';
import { MathEquation } from '../primitives/MathEquation';

const VB = '0 0 360 198';

const PALETTE: Record<
  'cyan' | 'violet' | 'amber' | 'emerald' | 'rose' | 'sky',
  { stroke: string; fill: string; text: string; glow: string }
> = {
  cyan: { stroke: '#06E5C3', fill: '#0A2528', text: '#5EEAD4', glow: '#06E5C3' },
  violet: { stroke: '#8B5CF6', fill: '#1B1333', text: '#DDD6FE', glow: '#8B5CF6' },
  amber: { stroke: '#F59E0B', fill: '#25180A', text: '#FDE68A', glow: '#F59E0B' },
  emerald: { stroke: '#10B981', fill: '#0A241B', text: '#6EE7B7', glow: '#10B981' },
  rose: { stroke: '#F43F5E', fill: '#26101B', text: '#FDA4AF', glow: '#F43F5E' },
  sky: { stroke: '#38BDF8', fill: '#0C1E33', text: '#7DD3FC', glow: '#38BDF8' },
};

const DEFAULT_ACCENTS: Array<'cyan' | 'sky' | 'violet' | 'amber' | 'emerald' | 'rose'> = [
  'cyan',
  'sky',
  'violet',
  'amber',
  'emerald',
  'rose',
];

function trimLabel(raw: string, maxChars: number): string {
  const s = String(raw || '').trim();
  if (s.length <= maxChars) return s;
  return `${s.slice(0, Math.max(3, maxChars - 1)).trimEnd()}…`;
}

function SceneDefs({ c1, c2 }: { c1: string; c2: string }) {
  return (
    <Defs>
      <SvgLinearGradient id="vsBg" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={c1} stopOpacity="0.22" />
        <Stop offset="0.52" stopColor="#09101E" stopOpacity="0.97" />
        <Stop offset="1" stopColor={c2} stopOpacity="0.22" />
      </SvgLinearGradient>
      <Marker id="vsArrowCyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#06E5C3" />
      </Marker>
      <Marker id="vsArrowSky" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#38BDF8" />
      </Marker>
      <Marker id="vsArrowViolet" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#A78BFA" />
      </Marker>
      <Marker id="vsArrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#F59E0B" />
      </Marker>
      <Marker id="vsArrowRose" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#F43F5E" />
      </Marker>
      <Marker id="vsArrowEmerald" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#10B981" />
      </Marker>
    </Defs>
  );
}

function markerFor(accent: 'cyan' | 'violet' | 'amber' | 'emerald' | 'rose' | 'sky'): string {
  switch (accent) {
    case 'sky':
      return 'url(#vsArrowSky)';
    case 'violet':
      return 'url(#vsArrowViolet)';
    case 'amber':
      return 'url(#vsArrowAmber)';
    case 'rose':
      return 'url(#vsArrowRose)';
    case 'emerald':
      return 'url(#vsArrowEmerald)';
    default:
      return 'url(#vsArrowCyan)';
  }
}

function renderSceneSvg(spec: VisualSceneDiagram) {
  const c1 = spec.accentPair?.[0] ?? '#06E5C3';
  const c2 = spec.accentPair?.[1] ?? '#8B5CF6';
  const kicker = trimLabel((spec.kicker || spec.title).toUpperCase(), 54);
  const footer = spec.footerNote ? trimLabel(spec.footerNote, 62) : '';

  if (spec.layout === 'token-strip') {
    const chips = spec.items.slice(0, 5);
    const gap = 8;
    const totalW = 332;
    const chipW = Math.floor((totalW - gap * (chips.length - 1)) / chips.length);
    const startX = 14 + Math.floor((totalW - (chipW * chips.length + gap * (chips.length - 1))) / 2);

    return (
      <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
        <SceneDefs c1={c1} c2={c2} />
        <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
        <SvgText x="16" y="20" fill="#7DD3FC" fontSize="8.6" fontWeight="700">{kicker}</SvgText>

        {/* Source input box */}
        <Rect x="16" y="30" width="328" height="34" rx="9" fill="#0F172A" stroke="#334155" strokeWidth="1.2" />
        <SvgText x="180" y="51" textAnchor="middle" fill="#F8FAFC" fontSize="11.5" fontWeight="700">
          {trimLabel(spec.inputLabel || spec.title, 44)}
        </SvgText>

        <Line x1="180" y1="64" x2="180" y2="82" stroke="#06E5C3" strokeWidth="2" markerEnd="url(#vsArrowCyan)" />

        {/* Chips */}
        {chips.map((item, idx) => {
          const acc = item.accent ?? DEFAULT_ACCENTS[idx % DEFAULT_ACCENTS.length]!;
          const p = PALETTE[acc];
          const x = startX + idx * (chipW + gap);
          const maxChars = Math.max(5, Math.floor(chipW / 6.8));
          return (
            <G key={`tk_${idx}`}>
              <Rect x={x} y="88" width={chipW} height="58" rx="10" fill={p.fill} stroke={p.stroke} strokeWidth="1.8" />
              <SvgText x={x + chipW / 2} y="111" textAnchor="middle" fill="#FFFFFF" fontSize="10.2" fontWeight="800">
                {trimLabel(item.label, maxChars)}
              </SvgText>
              <SvgText x={x + chipW / 2} y="131" textAnchor="middle" fill={p.text} fontSize="8.6" fontWeight="700">
                {trimLabel(item.value || item.sublabel || '', maxChars + 2)}
              </SvgText>
            </G>
          );
        })}

        {footer ? (
          <G>
            <Rect x="16" y="158" width="328" height="28" rx="8" fill="#101828" stroke="#1E293B" />
            <SvgText x="180" y="176" textAnchor="middle" fill="#CBD5E1" fontSize="8.6">
              {footer}
            </SvgText>
          </G>
        ) : null}
      </Svg>
    );
  }

  if (spec.layout === 'vector-bars') {
    const rows = spec.items.slice(0, 3);
    const rowH = rows.length <= 2 ? 64 : 46;
    const startY = rows.length <= 2 ? 32 : 28;
    const rowGap = rows.length <= 2 ? 12 : 8;

    return (
      <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
        <SceneDefs c1={c1} c2={c2} />
        <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
        <SvgText x="16" y="20" fill="#7DD3FC" fontSize="8.6" fontWeight="700">{kicker}</SvgText>

        {rows.map((item, idx) => {
          const acc = item.accent ?? DEFAULT_ACCENTS[idx % DEFAULT_ACCENTS.length]!;
          const p = PALETTE[acc];
          const y = startY + idx * (rowH + rowGap);
          const bars = (item.bars && item.bars.length > 0
            ? item.bars.slice(0, 3)
            : [
                { label: 'dim 1', pct: 82 },
                { label: 'dim 2', pct: 64 },
                { label: 'dim 3', pct: 28 },
              ]);
          return (
            <G key={`vb_${idx}`}>
              <Rect x="14" y={y} width="332" height={rowH} rx="10" fill="#0D1628" stroke={p.stroke} strokeOpacity="0.65" strokeWidth="1.4" />
              {/* Left label card */}
              <Rect x="20" y={y + 6} width="104" height={rowH - 12} rx="7" fill={p.fill} stroke={p.stroke} strokeWidth="1.2" />
              <SvgText x="72" y={y + rowH / 2 - (item.sublabel ? 2 : -4)} textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800">
                {trimLabel(item.label, 14)}
              </SvgText>
              {item.sublabel ? (
                <SvgText x="72" y={y + rowH / 2 + 10} textAnchor="middle" fill={p.text} fontSize="7.6" fontWeight="700">
                  {trimLabel(item.sublabel, 16)}
                </SvgText>
              ) : null}

              {/* Right horizontal feature bars */}
              {bars.map((b, bIdx) => {
                const barSpacing = (rowH - 12) / bars.length;
                const by = y + 8 + bIdx * barSpacing;
                const maxBarW = 114;
                const fillW = Math.max(6, Math.round((Math.min(100, Math.max(0, b.pct)) / 100) * maxBarW));
                return (
                  <G key={`b_${bIdx}`}>
                    <SvgText x="134" y={by + 7} fill="#94A3B8" fontSize="7.6" fontWeight="600">
                      {trimLabel(b.label, 11)}
                    </SvgText>
                    <Rect x="192" y={by + 1} width={maxBarW} height="7" rx="3.5" fill="#1E293B" />
                    <Rect x="192" y={by + 1} width={fillW} height="7" rx="3.5" fill={p.stroke} />
                    <SvgText x="313" y={by + 7} fill={p.text} fontSize="7.8" fontWeight="700">
                      {`${(b.pct / 100).toFixed(2)}`}
                    </SvgText>
                  </G>
                );
              })}
            </G>
          );
        })}

        {footer ? (
          <SvgText x="180" y="189" textAnchor="middle" fill="#94A3B8" fontSize="8.2">
            {footer}
          </SvgText>
        ) : null}
      </Svg>
    );
  }

  if (spec.layout === 'split-compare') {
    const left = spec.items[0]!;
    const right = spec.items[1] ?? spec.items[0]!;
    const lp = PALETTE[left.accent ?? 'rose'];
    const rp = PALETTE[right.accent ?? 'emerald'];

    return (
      <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
        <SceneDefs c1={lp.glow} c2={rp.glow} />
        <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
        <SvgText x="16" y="20" fill="#E2E8F0" fontSize="9.2" fontWeight="700">{kicker}</SvgText>

        {/* Left Card */}
        <Rect x="14" y="30" width="158" height="132" rx="12" fill={lp.fill} stroke={lp.stroke} strokeWidth="1.8" />
        <SvgText x="93" y="52" textAnchor="middle" fill={lp.text} fontSize="10" fontWeight="800">
          {trimLabel(left.label, 21)}
        </SvgText>
        <Line x1="28" y1="62" x2="158" y2="62" stroke={lp.stroke} strokeOpacity="0.35" strokeWidth="1" />
        <Rect x="24" y="72" width="138" height="44" rx="8" fill="#0B1120" stroke={lp.stroke} strokeOpacity="0.45" />
        <SvgText x="93" y="98" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800">
          {trimLabel(left.value || left.sublabel || '', 19)}
        </SvgText>
        <SvgText x="93" y="140" textAnchor="middle" fill="#CBD5E1" fontSize="8.4">
          {trimLabel(left.sublabel || '', 25)}
        </SvgText>

        {/* Center VS Badge */}
        <Line x1="180" y1="32" x2="180" y2="162" stroke="#334155" strokeDasharray="4,4" />
        <Circle cx="180" cy="94" r="13" fill="#0F172A" stroke="#64748B" strokeWidth="1.4" />
        <SvgText x="180" y="98" textAnchor="middle" fill="#E2E8F0" fontSize="8.5" fontWeight="800">VS</SvgText>

        {/* Right Card */}
        <Rect x="188" y="30" width="158" height="132" rx="12" fill={rp.fill} stroke={rp.stroke} strokeWidth="1.8" />
        <SvgText x="267" y="52" textAnchor="middle" fill={rp.text} fontSize="10" fontWeight="800">
          {trimLabel(right.label, 21)}
        </SvgText>
        <Line x1="202" y1="62" x2="332" y2="62" stroke={rp.stroke} strokeOpacity="0.35" strokeWidth="1" />
        <Rect x="198" y="72" width="138" height="44" rx="8" fill="#0B1120" stroke={rp.stroke} strokeOpacity="0.45" />
        <SvgText x="267" y="98" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800">
          {trimLabel(right.value || right.sublabel || '', 19)}
        </SvgText>
        <SvgText x="267" y="140" textAnchor="middle" fill="#CBD5E1" fontSize="8.4">
          {trimLabel(right.sublabel || '', 25)}
        </SvgText>

        {footer ? (
          <SvgText x="180" y="182" textAnchor="middle" fill="#94A3B8" fontSize="8.4">
            {footer}
          </SvgText>
        ) : null}
      </Svg>
    );
  }

  if (spec.layout === 'coordinate-plot') {
    const pts = spec.items.slice(0, 5);
    const originX = 44;
    const originY = 160;
    const plotW = 286;
    const plotH = 122;

    return (
      <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
        <SceneDefs c1={c1} c2={c2} />
        <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
        <SvgText x="16" y="20" fill="#7DD3FC" fontSize="8.6" fontWeight="700">{kicker}</SvgText>

        {/* Subtle blueprint grid */}
        <Line x1={originX} y1={originY - 40} x2={originX + plotW} y2={originY - 40} stroke="#1E293B" strokeDasharray="3,4" />
        <Line x1={originX} y1={originY - 82} x2={originX + plotW} y2={originY - 82} stroke="#1E293B" strokeDasharray="3,4" />
        <Line x1={originX + 95} y1="34" x2={originX + 95} y2={originY} stroke="#1E293B" strokeDasharray="3,4" />
        <Line x1={originX + 190} y1="34" x2={originX + 190} y2={originY} stroke="#1E293B" strokeDasharray="3,4" />

        {/* Axes */}
        <Line x1={originX} y1={originY} x2={originX + plotW} y2={originY} stroke="#475569" strokeWidth="1.5" />
        <Line x1={originX} y1="32" x2={originX} y2={originY} stroke="#475569" strokeWidth="1.5" />
        <Circle cx={originX} cy={originY} r="3.5" fill="#94A3B8" />

        {pts.map((item, idx) => {
          const acc = item.accent ?? DEFAULT_ACCENTS[idx % DEFAULT_ACCENTS.length]!;
          const p = PALETTE[acc];
          const px = originX + Math.round(((item.x ?? (25 + idx * 24)) / 100) * plotW);
          const py = originY - Math.round(((item.y ?? (75 - idx * 22)) / 100) * plotH);
          // Place left-half vectors' labels above-left of tip, right-half vectors' labels cleanly above/right
          const placeLeft = px < 190 && idx === 0;
          const anchorRight = !placeLeft && px > 235;
          const labelX = placeLeft ? Math.max(originX + 8, px - 6) : anchorRight ? px - 10 : px + 10;
          const labelAnchor = placeLeft ? 'end' : anchorRight ? 'end' : 'start';
          const labelY = Math.max(40, Math.min(originY - 14, placeLeft ? py - 10 : py - 6));

          return (
            <G key={`pt_${idx}`}>
              {item.isVector !== false ? (
                <Line
                  x1={originX}
                  y1={originY}
                  x2={px}
                  y2={py}
                  stroke={p.stroke}
                  strokeWidth="2.4"
                  markerEnd={markerFor(acc)}
                />
              ) : (
                <Circle cx={px} cy={py} r="6.5" fill={p.stroke} fillOpacity="0.88" stroke="#FFFFFF" strokeWidth="1.4" />
              )}
              <SvgText
                x={labelX}
                y={labelY}
                textAnchor={labelAnchor}
                fill={p.text}
                fontSize="8.8"
                fontWeight="700"
              >
                {trimLabel(item.label, 20)}
              </SvgText>
              {item.value ? (
                <SvgText
                  x={labelX}
                  y={labelY + 11}
                  textAnchor={labelAnchor}
                  fill="#94A3B8"
                  fontSize="7.6"
                >
                  {trimLabel(item.value, 18)}
                </SvgText>
              ) : null}
            </G>
          );
        })}

        {footer ? (
          <SvgText x="180" y="182" textAnchor="middle" fill="#CBD5E1" fontSize="8.4">
            {footer}
          </SvgText>
        ) : null}
      </Svg>
    );
  }

  if (spec.layout === 'stacked-layers') {
    const layers = spec.items.slice(0, 4);
    const layerH = layers.length <= 3 ? 38 : 30;
    const gap = layers.length <= 3 ? 10 : 7;
    const startY = 30;

    return (
      <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
        <SceneDefs c1={c1} c2={c2} />
        <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
        <SvgText x="16" y="20" fill="#7DD3FC" fontSize="8.6" fontWeight="700">{kicker}</SvgText>

        {layers.map((item, idx) => {
          const acc = item.accent ?? DEFAULT_ACCENTS[idx % DEFAULT_ACCENTS.length]!;
          const p = PALETTE[acc];
          const y = startY + idx * (layerH + gap);
          return (
            <G key={`ly_${idx}`}>
              <Rect x="16" y={y} width="328" height={layerH} rx="9" fill={p.fill} stroke={p.stroke} strokeWidth="1.5" />
              <Circle cx="34" cy={y + layerH / 2} r="9" fill="#0B1120" stroke={p.stroke} strokeWidth="1.2" />
              <SvgText x="34" y={y + layerH / 2 + 3.5} textAnchor="middle" fill={p.text} fontSize="8.5" fontWeight="800">
                {`${idx + 1}`}
              </SvgText>
              <SvgText x="52" y={y + layerH / 2 - (item.sublabel && layerH >= 34 ? 2 : -3.5)} fill="#FFFFFF" fontSize="9.8" fontWeight="700">
                {trimLabel(item.label, 28)}
              </SvgText>
              {item.sublabel && layerH >= 34 ? (
                <SvgText x="52" y={y + layerH / 2 + 10} fill="#94A3B8" fontSize="7.8">
                  {trimLabel(item.sublabel, 34)}
                </SvgText>
              ) : null}
              {item.value ? (
                <G>
                  <Rect x="256" y={y + 6} width="80" height={layerH - 12} rx="6" fill="#0B1120" stroke={p.stroke} strokeOpacity="0.6" />
                  <SvgText x="296" y={y + layerH / 2 + 3} textAnchor="middle" fill={p.text} fontSize="8.2" fontWeight="700">
                    {trimLabel(item.value, 13)}
                  </SvgText>
                </G>
              ) : null}
            </G>
          );
        })}

        {footer ? (
          <SvgText x="180" y="186" textAnchor="middle" fill="#94A3B8" fontSize="8.2">
            {footer}
          </SvgText>
        ) : null}
      </Svg>
    );
  }

  if (spec.layout === 'memory-heap') {
    const entries = spec.items.slice(0, 3);
    const rowH = entries.length <= 2 ? 54 : 38;
    const gap = entries.length <= 2 ? 14 : 9;
    const startY = 34;

    return (
      <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
        <SceneDefs c1={c1} c2={c2} />
        <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
        <SvgText x="16" y="20" fill="#7DD3FC" fontSize="8.6" fontWeight="700">{kicker}</SvgText>
        <SvgText x="62" y="31" textAnchor="middle" fill="#64748B" fontSize="7.4" fontWeight="700">REFERENCES / STACK</SvgText>
        <SvgText x="256" y="31" textAnchor="middle" fill="#64748B" fontSize="7.4" fontWeight="700">ALLOCATED HEAP / STORE</SvgText>

        {entries.map((item, idx) => {
          const acc = item.accent ?? DEFAULT_ACCENTS[idx % DEFAULT_ACCENTS.length]!;
          const p = PALETTE[acc];
          const y = startY + 4 + idx * (rowH + gap);
          const cy = y + rowH / 2;
          return (
            <G key={`mh_${idx}`}>
              <Rect x="16" y={y} width="96" height={rowH} rx="8" fill="#0F172A" stroke={p.stroke} strokeWidth="1.5" />
              <SvgText x="64" y={cy + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="9.2" fontWeight="700">
                {trimLabel(item.label, 14)}
              </SvgText>
              <Path
                d={`M 112 ${cy} C 138 ${cy}, 144 ${cy}, 166 ${cy}`}
                fill="none"
                stroke={p.stroke}
                strokeWidth="2"
                markerEnd={markerFor(acc)}
              />
              <Rect x="170" y={y} width="174" height={rowH} rx="9" fill={p.fill} stroke={p.stroke} strokeWidth="1.6" />
              <SvgText x="182" y={cy - (item.sublabel ? 3 : -3.5)} fill={p.text} fontSize="9.2" fontWeight="800">
                {trimLabel(item.value || item.label, 22)}
              </SvgText>
              {item.sublabel ? (
                <SvgText x="182" y={cy + 10} fill="#94A3B8" fontSize="7.6">
                  {trimLabel(item.sublabel, 26)}
                </SvgText>
              ) : null}
            </G>
          );
        })}

        {footer ? (
          <SvgText x="180" y="187" textAnchor="middle" fill="#94A3B8" fontSize="8.2">
            {footer}
          </SvgText>
        ) : null}
      </Svg>
    );
  }

  if (spec.layout === 'timeline-gantt') {
    const lanes = spec.items.slice(0, 4);
    const laneH = lanes.length <= 3 ? 34 : 26;
    const gap = lanes.length <= 3 ? 10 : 7;
    const startY = 36;
    const trackX = 114;
    const trackW = 226;

    return (
      <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
        <SceneDefs c1={c1} c2={c2} />
        <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
        <SvgText x="16" y="20" fill="#7DD3FC" fontSize="8.6" fontWeight="700">{kicker}</SvgText>

        {/* Time gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
          const gx = trackX + Math.round(t * trackW);
          return (
            <G key={`tg_${i}`}>
              <Line x1={gx} y1="32" x2={gx} y2="168" stroke="#1E293B" strokeDasharray="3,4" />
              <SvgText x={gx} y="30" textAnchor="middle" fill="#64748B" fontSize="7.2">{`t${i}`}</SvgText>
            </G>
          );
        })}

        {lanes.map((item, idx) => {
          const acc = item.accent ?? DEFAULT_ACCENTS[idx % DEFAULT_ACCENTS.length]!;
          const p = PALETTE[acc];
          const y = startY + idx * (laneH + gap);
          const startPct = typeof item.x === 'number' ? Math.max(0, Math.min(70, item.x)) : idx * 18;
          const widthPct = typeof item.y === 'number' ? Math.max(18, Math.min(100 - startPct, item.y)) : Math.max(24, 52 - idx * 6);
          const bx = trackX + Math.round((startPct / 100) * trackW);
          const bw = Math.max(36, Math.round((widthPct / 100) * trackW));
          return (
            <G key={`tl_${idx}`}>
              <SvgText x="16" y={y + laneH / 2 + 3} fill="#E2E8F0" fontSize="8.6" fontWeight="700">
                {trimLabel(item.label, 14)}
              </SvgText>
              <Rect x={trackX} y={y + 4} width={trackW} height={laneH - 8} rx="5" fill="#0D1628" />
              <Rect x={bx} y={y + 4} width={bw} height={laneH - 8} rx="5" fill={p.fill} stroke={p.stroke} strokeWidth="1.5" />
              <SvgText x={bx + bw / 2} y={y + laneH / 2 + 3} textAnchor="middle" fill={p.text} fontSize="7.8" fontWeight="700">
                {trimLabel(item.value || item.sublabel || '', Math.max(6, Math.floor(bw / 5.8)))}
              </SvgText>
            </G>
          );
        })}

        {footer ? (
          <SvgText x="180" y="185" textAnchor="middle" fill="#94A3B8" fontSize="8.2">
            {footer}
          </SvgText>
        ) : null}
      </Svg>
    );
  }

  if (spec.layout === 'tree-branch') {
    const root = spec.items[0]!;
    const children = spec.items.slice(1, 4);
    const rootP = PALETTE[root.accent ?? 'cyan'];
    const childW = children.length <= 2 ? 148 : 102;
    const gap = children.length <= 2 ? 26 : 12;
    const totalW = children.length * childW + (children.length - 1) * gap;
    const startX = Math.floor((360 - totalW) / 2);

    return (
      <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
        <SceneDefs c1={c1} c2={c2} />
        <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
        <SvgText x="16" y="20" fill="#7DD3FC" fontSize="8.6" fontWeight="700">{kicker}</SvgText>

        {/* Root Node */}
        <Rect x="94" y="28" width="172" height="44" rx="11" fill={rootP.fill} stroke={rootP.stroke} strokeWidth="1.8" />
        <SvgText x="180" y="47" textAnchor="middle" fill="#FFFFFF" fontSize="9.8" fontWeight="800">
          {trimLabel(root.label, 24)}
        </SvgText>
        <SvgText x="180" y="62" textAnchor="middle" fill={rootP.text} fontSize="8" fontWeight="700">
          {trimLabel(root.value || root.sublabel || '', 26)}
        </SvgText>

        {/* Branches & Children */}
        {children.map((ch, idx) => {
          const acc = ch.accent ?? DEFAULT_ACCENTS[(idx + 1) % DEFAULT_ACCENTS.length]!;
          const p = PALETTE[acc];
          const cx = startX + idx * (childW + gap);
          const midX = cx + childW / 2;
          return (
            <G key={`tb_${idx}`}>
              <Path
                d={`M 180 72 C 180 92, ${midX} 86, ${midX} 106`}
                fill="none"
                stroke={p.stroke}
                strokeWidth="1.8"
                markerEnd={markerFor(acc)}
              />
              <Rect x={cx} y="110" width={childW} height="54" rx="10" fill={p.fill} stroke={p.stroke} strokeWidth="1.6" />
              <SvgText x={midX} y="130" textAnchor="middle" fill="#FFFFFF" fontSize={children.length <= 2 ? '9.4' : '8.5'} fontWeight="800">
                {trimLabel(ch.label, children.length <= 2 ? 20 : 14)}
              </SvgText>
              <SvgText x={midX} y="145" textAnchor="middle" fill={p.text} fontSize="8" fontWeight="700">
                {trimLabel(ch.value || '', children.length <= 2 ? 20 : 14)}
              </SvgText>
              {ch.sublabel ? (
                <SvgText x={midX} y="157" textAnchor="middle" fill="#94A3B8" fontSize="7.2">
                  {trimLabel(ch.sublabel, children.length <= 2 ? 24 : 16)}
                </SvgText>
              ) : null}
            </G>
          );
        })}

        {footer ? (
          <SvgText x="180" y="184" textAnchor="middle" fill="#94A3B8" fontSize="8.2">
            {footer}
          </SvgText>
        ) : null}
      </Svg>
    );
  }

  if (spec.layout === 'distribution-curve') {
    const first = spec.items[0]!;
    const second = spec.items[1];
    const p1 = PALETTE[first.accent ?? 'cyan'];
    const p2 = PALETTE[second?.accent ?? 'rose'];

    return (
      <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
        <SceneDefs c1={p1.glow} c2={p2.glow} />
        <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
        <SvgText x="16" y="20" fill="#7DD3FC" fontSize="8.6" fontWeight="700">{kicker}</SvgText>

        {/* Baseline Axis */}
        <Line x1="24" y1="152" x2="336" y2="152" stroke="#475569" strokeWidth="1.4" />

        {/* Curve 1 (Baseline / Null / Training) */}
        <Path
          d="M 32 152 C 74 152, 92 44, 134 44 C 176 44, 194 152, 236 152 Z"
          fill={p1.stroke}
          fillOpacity="0.18"
        />
        <Path
          d="M 32 152 C 74 152, 92 44, 134 44 C 176 44, 194 152, 236 152"
          fill="none"
          stroke={p1.stroke}
          strokeWidth="2.4"
        />
        <Line x1="134" y1="44" x2="134" y2="152" stroke={p1.stroke} strokeDasharray="3,3" strokeWidth="1.2" />
        <Rect x="44" y="26" width="128" height="26" rx="6" fill="#0B1324" stroke={p1.stroke} strokeOpacity="0.7" />
        <SvgText x="108" y="38" textAnchor="middle" fill={p1.text} fontSize="8.2" fontWeight="800">
          {trimLabel(first.label, 18)}
        </SvgText>
        <SvgText x="108" y="48" textAnchor="middle" fill="#94A3B8" fontSize="7.2">
          {trimLabel(first.value || first.sublabel || '', 20)}
        </SvgText>

        {/* Curve 2 (Shifted / Alternative / Live Drift) */}
        {second ? (
          <G>
            <Path
              d="M 134 152 C 176 152, 194 56, 236 56 C 278 56, 296 152, 332 152 Z"
              fill={p2.stroke}
              fillOpacity="0.2"
            />
            <Path
              d="M 134 152 C 176 152, 194 56, 236 56 C 278 56, 296 152, 332 152"
              fill="none"
              stroke={p2.stroke}
              strokeWidth="2.4"
            />
            <Line x1="236" y1="56" x2="236" y2="152" stroke={p2.stroke} strokeDasharray="3,3" strokeWidth="1.2" />
            <Rect x="192" y="26" width="144" height="26" rx="6" fill="#0B1324" stroke={p2.stroke} strokeOpacity="0.7" />
            <SvgText x="264" y="38" textAnchor="middle" fill={p2.text} fontSize="8.2" fontWeight="800">
              {trimLabel(second.label, 20)}
            </SvgText>
            <SvgText x="264" y="48" textAnchor="middle" fill="#94A3B8" fontSize="7.2">
              {trimLabel(second.value || second.sublabel || '', 22)}
            </SvgText>
          </G>
        ) : null}

        {footer ? (
          <SvgText x="180" y="178" textAnchor="middle" fill="#CBD5E1" fontSize="8.3">
            {footer}
          </SvgText>
        ) : null}
      </Svg>
    );
  }

  if (spec.layout === 'matrix-grid') {
    const cells = spec.items.slice(0, 6);
    const cols = cells.length <= 4 ? 2 : 3;
    const cellW = cols === 2 ? 156 : 102;
    const cellH = cells.length <= 3 ? 86 : 56;
    const gap = 10;
    const totalW = cols * cellW + (cols - 1) * gap;
    const startX = Math.floor((360 - totalW) / 2);
    const startY = cells.length <= 3 ? 44 : 34;

    return (
      <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
        <SceneDefs c1={c1} c2={c2} />
        <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
        <SvgText x="16" y="20" fill="#7DD3FC" fontSize="8.6" fontWeight="700">{kicker}</SvgText>

        {cells.map((item, idx) => {
          const acc = item.accent ?? DEFAULT_ACCENTS[idx % DEFAULT_ACCENTS.length]!;
          const p = PALETTE[acc];
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          const x = startX + c * (cellW + gap);
          const y = startY + r * (cellH + gap);
          return (
            <G key={`mg_${idx}`}>
              <Rect x={x} y={y} width={cellW} height={cellH} rx="9" fill={p.fill} stroke={p.stroke} strokeWidth="1.6" />
              <SvgText x={x + cellW / 2} y={y + (cellH >= 70 ? 28 : 20)} textAnchor="middle" fill={p.text} fontSize="8.8" fontWeight="800">
                {trimLabel(item.label, cols === 2 ? 22 : 14)}
              </SvgText>
              <SvgText x={x + cellW / 2} y={y + (cellH >= 70 ? 50 : 37)} textAnchor="middle" fill="#FFFFFF" fontSize="10.2" fontWeight="800">
                {trimLabel(item.value || '', cols === 2 ? 20 : 13)}
              </SvgText>
              {item.sublabel ? (
                <SvgText x={x + cellW / 2} y={y + (cellH >= 70 ? 68 : 49)} textAnchor="middle" fill="#94A3B8" fontSize="7.3">
                  {trimLabel(item.sublabel, cols === 2 ? 24 : 15)}
                </SvgText>
              ) : null}
            </G>
          );
        })}

        {footer ? (
          <SvgText x="180" y="182" textAnchor="middle" fill="#94A3B8" fontSize="8.2">
            {footer}
          </SvgText>
        ) : null}
      </Svg>
    );
  }

  if (spec.layout === 'state-cycle') {
    const nodes = spec.items.slice(0, 3);
    const n0 = nodes[0]!;
    const n1 = nodes[1] ?? n0;
    const n2 = nodes[2] ?? n1;
    const p0 = PALETTE[n0.accent ?? 'sky'];
    const p1 = PALETTE[n1.accent ?? 'cyan'];
    const p2 = PALETTE[n2.accent ?? 'violet'];

    return (
      <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
        <SceneDefs c1={p0.glow} c2={p2.glow} />
        <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
        <SvgText x="16" y="20" fill="#7DD3FC" fontSize="8.6" fontWeight="700">{kicker}</SvgText>

        {/* Top Node */}
        <Rect x="108" y="28" width="144" height="38" rx="10" fill={p0.fill} stroke={p0.stroke} strokeWidth="1.8" />
        <SvgText x="180" y="45" textAnchor="middle" fill="#FFFFFF" fontSize="9.4" fontWeight="800">
          {trimLabel(n0.label, 20)}
        </SvgText>
        <SvgText x="180" y="58" textAnchor="middle" fill={p0.text} fontSize="7.6" fontWeight="700">
          {trimLabel(n0.value || n0.sublabel || '', 22)}
        </SvgText>

        {/* Bottom-Right Node */}
        <Rect x="206" y="114" width="136" height="42" rx="10" fill={p1.fill} stroke={p1.stroke} strokeWidth="1.8" />
        <SvgText x="274" y="133" textAnchor="middle" fill="#FFFFFF" fontSize="9.2" fontWeight="800">
          {trimLabel(n1.label, 19)}
        </SvgText>
        <SvgText x="274" y="147" textAnchor="middle" fill={p1.text} fontSize="7.6" fontWeight="700">
          {trimLabel(n1.value || n1.sublabel || '', 21)}
        </SvgText>

        {/* Bottom-Left Node */}
        <Rect x="18" y="114" width="136" height="42" rx="10" fill={p2.fill} stroke={p2.stroke} strokeWidth="1.8" />
        <SvgText x="86" y="133" textAnchor="middle" fill="#FFFFFF" fontSize="9.2" fontWeight="800">
          {trimLabel(n2.label, 19)}
        </SvgText>
        <SvgText x="86" y="147" textAnchor="middle" fill={p2.text} fontSize="7.6" fontWeight="700">
          {trimLabel(n2.value || n2.sublabel || '', 21)}
        </SvgText>

        {/* Curved Cycle Arrows */}
        <Path d="M 252 50 Q 292 70 282 110" fill="none" stroke={p1.stroke} strokeWidth="2" markerEnd={markerFor(n1.accent ?? 'cyan')} />
        <Line x1="204" y1="135" x2="158" y2="135" stroke={p2.stroke} strokeWidth="2" markerEnd={markerFor(n2.accent ?? 'violet')} />
        <Path d="M 78 112 Q 70 70 104 50" fill="none" stroke={p0.stroke} strokeWidth="2" markerEnd={markerFor(n0.accent ?? 'sky')} />

        {/* Center Guard Pill */}
        <Rect x="134" y="76" width="92" height="24" rx="12" fill="#1A1408" stroke="#F59E0B" strokeWidth="1.3" />
        <SvgText x="180" y="91" textAnchor="middle" fill="#FDE68A" fontSize="7.8" fontWeight="700">
          {trimLabel(spec.inputLabel || 'Bounded Loop', 15)}
        </SvgText>

        {footer ? (
          <SvgText x="180" y="180" textAnchor="middle" fill="#94A3B8" fontSize="8.2">
            {footer}
          </SvgText>
        ) : null}
      </Svg>
    );
  }

  // Default: 'transform-flow' (2 or 3 glowing connected cards transforming data step-by-step)
  const nodes = spec.items.slice(0, 3);
  const gap = nodes.length === 2 ? 22 : 12;
  const cardW = nodes.length === 2 ? 152 : 104;
  const totalW = nodes.length * cardW + (nodes.length - 1) * gap;
  const startX = Math.floor((360 - totalW) / 2);

  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <SceneDefs c1={c1} c2={c2} />
      <Rect x="2" y="2" width="356" height="194" rx="14" fill="url(#vsBg)" stroke="#1E293B" strokeWidth="1.2" />
      <SvgText x="16" y="20" fill="#7DD3FC" fontSize="9.2" fontWeight="700">{kicker}</SvgText>

      {nodes.map((item, idx) => {
        const acc = item.accent ?? DEFAULT_ACCENTS[idx % DEFAULT_ACCENTS.length]!;
        const p = PALETTE[acc];
        const x = startX + idx * (cardW + gap);
        const maxTitle = nodes.length === 2 ? 21 : 15;
        const maxVal = nodes.length === 2 ? 22 : 16;
        return (
          <G key={`tf_${idx}`}>
            <Rect x={x} y="38" width={cardW} height="110" rx="12" fill={p.fill} stroke={p.stroke} strokeWidth="1.8" />
            <SvgText x={x + cardW / 2} y="60" textAnchor="middle" fill={p.text} fontSize={nodes.length === 2 ? '9.8' : '8.8'} fontWeight="800">
              {trimLabel(item.label, maxTitle)}
            </SvgText>
            <Rect x={x + 6} y="71" width={cardW - 12} height="36" rx="7" fill="#0B1120" stroke={p.stroke} strokeOpacity="0.45" />
            <SvgText x={x + cardW / 2} y="93" textAnchor="middle" fill="#FFFFFF" fontSize={nodes.length === 2 ? '9.8' : '8.6'} fontWeight="700">
              {trimLabel(item.value || item.sublabel || '', maxVal)}
            </SvgText>
            {item.sublabel ? (
              <SvgText x={x + cardW / 2} y="128" textAnchor="middle" fill="#94A3B8" fontSize="7.4">
                {trimLabel(item.sublabel, maxVal + 3)}
              </SvgText>
            ) : null}

            {idx < nodes.length - 1 ? (
              <Line
                x1={x + cardW + 1}
                y1="93"
                x2={x + cardW + gap - 3}
                y2="93"
                stroke={p.stroke}
                strokeWidth="2"
                markerEnd={markerFor(acc)}
              />
            ) : null}
          </G>
        );
      })}

      {footer ? (
        <Rect x="16" y="160" width="328" height="26" rx="8" fill="#101828" stroke="#1E293B" />
      ) : null}
      {footer ? (
        <SvgText x="180" y="177" textAnchor="middle" fill="#CBD5E1" fontSize="8.4">
          {footer}
        </SvgText>
      ) : null}
    </Svg>
  );
}

export function VisualSceneDiagramView({
  spec,
  expanded,
  onExpand,
}: {
  spec: VisualSceneDiagram;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.frame,
        expanded && styles.frameExpanded,
        {
          backgroundColor: '#0A101E',
          borderColor: expanded ? '#334155' : colors.border,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Sparkles size={13} color="#06E5C3" strokeWidth={2.2} />
          <Text style={styles.title} numberOfLines={1}>
            {spec.title}
          </Text>
        </View>
        {onExpand ? (
          <Pressable
            onPress={onExpand}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Expand visual scene"
            style={styles.expandBtn}
          >
            <Maximize2 size={11} color="#CBD5E1" />
            <Text style={styles.expandBtnText}>Expand</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.svgStage, expanded && styles.svgStageExpanded]}>
        {renderSceneSvg(spec)}
      </View>

      {spec.equation ? (
        <View style={styles.equationBanner}>
          <MathEquation
            expression={spec.equation}
            size={expanded ? 17 : 13.5}
            color="#F8FAFC"
            accentColor="#5EEAD4"
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  frameExpanded: {
    borderRadius: RADII.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  title: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: '#F1F5F9',
    flex: 1,
  },
  expandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(148, 163, 184, 0.25)',
  },
  expandBtnText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 10.5,
    color: '#CBD5E1',
  },
  svgStage: {
    width: '100%',
    aspectRatio: 360 / 218,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  svgStageExpanded: {
    aspectRatio: 360 / 215,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  equationBanner: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(6, 229, 195, 0.22)',
    backgroundColor: 'rgba(6, 229, 195, 0.06)',
    alignItems: 'center',
  },
});
