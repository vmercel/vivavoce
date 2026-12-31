import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Maximize2, Sparkles } from 'lucide-react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Marker,
  Path,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import type { ConceptDiagramTemplate, DiagramSpec } from '@vivavo/shared';
import { FONTS, haptics, RADII, useTheme } from '../../core';
import { MathEquation } from '../primitives/MathEquation';
import { RichText } from '../primitives/RichText';
import { renderExtendedDomainSvg } from './DomainDiagrams';

type ConceptDiagramSpec = Extract<DiagramSpec, { kind: 'concept-diagram' }>;

const MATH_FONT = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'Georgia',
});

/**
 * Shared SVG arrow marker definitions for crisp textbook schematics.
 */
function TextbookMarkers() {
  return (
    <Defs>
      <Marker id="tbArrowCyan" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#06E5C3" />
      </Marker>
      <Marker id="tbArrowSlate" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#94A3B8" />
      </Marker>
      <Marker id="tbArrowViolet" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#A78BFA" />
      </Marker>
      <Marker id="tbArrowAmber" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#FBBF24" />
      </Marker>
      <Marker id="tbArrowRose" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#FB7185" />
      </Marker>
      <SvgLinearGradient id="tbCyanFill" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#06E5C3" stopOpacity="0.34" />
        <Stop offset="1" stopColor="#06E5C3" stopOpacity="0.03" />
      </SvgLinearGradient>
      <SvgLinearGradient id="tbVioletFill" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#8B5CF6" stopOpacity="0.32" />
        <Stop offset="1" stopColor="#8B5CF6" stopOpacity="0.04" />
      </SvgLinearGradient>
      <SvgLinearGradient id="tbAmberFill" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#F59E0B" stopOpacity="0.28" />
        <Stop offset="1" stopColor="#F59E0B" stopOpacity="0.04" />
      </SvgLinearGradient>
    </Defs>
  );
}

/* 1. PERCEPTRON / MLP NEURON SCHEMATIC */
function PerceptronMlpSvg() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      {/* Subtle blueprint axes / guide grid */}
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      {/* Section kickers */}
      <SvgText x="38" y="21" fill="#64748B" fontSize="8.5" fontWeight="700" textAnchor="middle">INPUTS</SvgText>
      <SvgText x="102" y="21" fill="#64748B" fontSize="8.5" fontWeight="700" textAnchor="middle">WEIGHTS</SvgText>
      <SvgText x="166" y="21" fill="#64748B" fontSize="8.5" fontWeight="700" textAnchor="middle">SUM + BIAS</SvgText>
      <SvgText x="255" y="21" fill="#64748B" fontSize="8.5" fontWeight="700" textAnchor="middle">ACTIVATION</SvgText>
      <SvgText x="330" y="21" fill="#64748B" fontSize="8.5" fontWeight="700" textAnchor="middle">OUT</SvgText>

      {/* Synaptic arrows x1, x2, x3 -> Σ */}
      <Line x1="56" y1="52" x2="140" y2="85" stroke="#38BDF8" strokeWidth="1.6" markerEnd="url(#tbArrowCyan)" />
      <Line x1="56" y1="92" x2="138" y2="92" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#tbArrowCyan)" />
      <Line x1="56" y1="132" x2="140" y2="100" stroke="#A78BFA" strokeWidth="1.6" markerEnd="url(#tbArrowViolet)" />

      {/* Weight labels along synapses */}
      <Rect x="84" y="47" width="24" height="15" rx="4" fill="#0F172A" stroke="#38BDF8" strokeWidth="0.9" />
      <SvgText x="96" y="58" fill="#7DD3FC" fontSize="10" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">w₁</SvgText>

      <Rect x="84" y="84" width="24" height="15" rx="4" fill="#0F172A" stroke="#06E5C3" strokeWidth="0.9" />
      <SvgText x="96" y="95" fill="#5EEAD4" fontSize="10" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">w₂</SvgText>

      <Rect x="84" y="119" width="24" height="15" rx="4" fill="#0F172A" stroke="#A78BFA" strokeWidth="0.9" />
      <SvgText x="96" y="130" fill="#DDD6FE" fontSize="10" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">w₃</SvgText>

      {/* Input nodes */}
      {[
        { y: 52, lbl: 'x₁', stroke: '#38BDF8' },
        { y: 92, lbl: 'x₂', stroke: '#06E5C3' },
        { y: 132, lbl: 'x₃', stroke: '#A78BFA' },
      ].map((n) => (
        <G key={n.lbl}>
          <Circle cx="38" cy={n.y} r="15" fill="#0F1A2E" stroke={n.stroke} strokeWidth="1.6" />
          <SvgText x="38" y={n.y + 4} fill="#F8FAFC" fontSize="12.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">
            {n.lbl}
          </SvgText>
        </G>
      ))}

      {/* Bias input arrow from top */}
      <Line x1="166" y1="36" x2="166" y2="64" stroke="#FBBF24" strokeWidth="1.6" markerEnd="url(#tbArrowAmber)" />
      <Rect x="150" y="29" width="32" height="16" rx="4" fill="#1C1508" stroke="#FBBF24" strokeWidth="1" />
      <SvgText x="166" y="40.5" fill="#FDE68A" fontSize="10" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">+ b</SvgText>

      {/* Weighted-Sum Node Σ */}
      <Circle cx="166" cy="92" r="24" fill="#0E2233" stroke="#06E5C3" strokeWidth="2" />
      <SvgText x="166" y="99" fill="#5EEAD4" fontSize="22" fontFamily={MATH_FONT} textAnchor="middle">Σ</SvgText>
      <SvgText x="166" y="130" fill="#94A3B8" fontSize="9.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">z = w·x + b</SvgText>

      {/* Arrow Σ -> Activation */}
      <Line x1="190" y1="92" x2="215" y2="92" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#tbArrowCyan)" />
      <SvgText x="203" y="85" fill="#7DD3FC" fontSize="10.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">z</SvgText>

      {/* Drawn Activation Curve Box (ReLU solid cyan + GELU dashed violet) */}
      <Rect x="219" y="54" width="74" height="76" rx="10" fill="#0D1528" stroke="#8B5CF6" strokeWidth="1.6" />
      {/* Mini axes inside activation box */}
      <Line x1="227" y1="106" x2="285" y2="106" stroke="#334155" strokeWidth="1" />
      <Line x1="256" y1="62" x2="256" y2="118" stroke="#334155" strokeWidth="1" />
      {/* ReLU kinked curve: flat 0 for z<0, slope 1 for z>0 */}
      <Path d="M 229 106 L 256 106 L 284 68" fill="none" stroke="#06E5C3" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Smooth GELU curve slightly dipping below 0 */}
      <Path d="M 229 106 C 242 106, 248 112, 256 106 C 266 98, 274 82, 284 68" fill="none" stroke="#C4B5FD" strokeWidth="1.5" strokeDasharray="3,2.5" />
      {/* Legend below mini-plot */}
      <SvgText x="242" y="124" fill="#5EEAD4" fontSize="8" fontWeight="700" textAnchor="middle">ReLU</SvgText>
      <SvgText x="272" y="124" fill="#C4B5FD" fontSize="8" fontWeight="700" textAnchor="middle">GELU</SvgText>

      {/* Output arrow & node ŷ */}
      <Line x1="293" y1="92" x2="311" y2="92" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#tbArrowCyan)" />
      <Circle cx="330" cy="92" r="16" fill="#0A2825" stroke="#10B981" strokeWidth="1.8" />
      <SvgText x="330" y="96.5" fill="#6EE7B7" fontSize="13.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">ŷ</SvgText>
      <SvgText x="330" y="122" fill="#94A3B8" fontSize="8.5" textAnchor="middle">σ(z)</SvgText>

      {/* Bottom concise label */}
      <SvgText x="180" y="158" fill="#94A3B8" fontSize="8.8" textAnchor="middle">
        Linear sum z = w·x + b → non-linear activation σ(z) → ŷ
      </SvgText>
    </Svg>
  );
}

/* 1b. TRUE MATHEMATICAL ACTIVATION FUNCTIONS & DERIVATIVES (ReLU vs Sigmoid vs GELU) */
function ActivationFunctionsSvg() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      {/* LEFT PANEL: f(z) — True Activation Curves */}
      <SvgText x="94" y="20" fill="#E2E8F0" fontSize="8.6" fontWeight="700" textAnchor="middle">ACTIVATION f(z)</SvgText>
      {/* Coordinate grid & axes (origin at x=94, y=118) */}
      <Line x1="20" y1="118" x2="168" y2="118" stroke="#475569" strokeWidth="1.2" markerEnd="url(#tbArrowSlate)" />
      <Line x1="94" y1="140" x2="94" y2="30" stroke="#475569" strokeWidth="1.2" markerEnd="url(#tbArrowSlate)" />
      <Line x1="22" y1="70" x2="164" y2="70" stroke="#334155" strokeWidth="0.9" strokeDasharray="3,3" />
      <SvgText x="86" y="73" fill="#64748B" fontSize="8" textAnchor="end">1.0</SvgText>
      <SvgText x="86" y="129" fill="#64748B" fontSize="8" textAnchor="end">0</SvgText>
      <SvgText x="166" y="131" fill="#94A3B8" fontSize="9.5" fontFamily={MATH_FONT} fontStyle="italic">z</SvgText>

      {/* True ReLU(z) = max(0, z): flat 0 on left, 45-deg straight line on right */}
      <Path
        d="M 24 118 L 94 118 L 152 38"
        fill="none"
        stroke="#06E5C3"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* True Sigmoid σ(z) = 1/(1+e^-z): classic S-curve from 0 through (0, 0.5) to asymptote 1.0 */}
      <Path
        d="M 24 117 C 52 117, 72 114, 94 94 C 116 74, 136 71, 164 70"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Sigmoid inflection point (0, 0.5) */}
      <Circle cx="94" cy="94" r="3" fill="#F59E0B" />
      <SvgText x="122" y="42" fill="#5EEAD4" fontSize="8.6" fontWeight="700">ReLU</SvgText>
      <SvgText x="132" y="64" fill="#FBBF24" fontSize="8.4" fontWeight="700">Sigmoid</SvgText>

      {/* Center vertical divider */}
      <Line x1="184" y1="18" x2="184" y2="144" stroke="#1E293B" strokeWidth="1" strokeDasharray="3,3" />

      {/* RIGHT PANEL: f'(z) — Derivatives (Backprop Gradient Flow) */}
      <SvgText x="272" y="20" fill="#E2E8F0" fontSize="8.6" fontWeight="700" textAnchor="middle">DERIVATIVE f′(z) (GRADIENT)</SvgText>
      {/* Coordinate axes (origin at x=272, y=118; y=46 is 1.0, y=98 is 0.25) */}
      <Line x1="198" y1="118" x2="346" y2="118" stroke="#475569" strokeWidth="1.2" markerEnd="url(#tbArrowSlate)" />
      <Line x1="272" y1="140" x2="272" y2="30" stroke="#475569" strokeWidth="1.2" markerEnd="url(#tbArrowSlate)" />
      <Line x1="202" y1="46" x2="342" y2="46" stroke="#334155" strokeWidth="0.9" strokeDasharray="3,3" />
      <SvgText x="266" y="49" fill="#5EEAD4" fontSize="8" textAnchor="end">1.0</SvgText>
      <SvgText x="266" y="100" fill="#FBBF24" fontSize="8" textAnchor="end">0.25</SvgText>
      <SvgText x="344" y="131" fill="#94A3B8" fontSize="9.5" fontFamily={MATH_FONT} fontStyle="italic">z</SvgText>

      {/* ReLU'(z): step function 0 for z<0, constant 1.0 for z>0 */}
      <Path d="M 202 118 L 272 118" fill="none" stroke="#06E5C3" strokeWidth="2.1" />
      <Path d="M 272 46 L 340 46" fill="none" stroke="#06E5C3" strokeWidth="2.3" />
      <Circle cx="272" cy="46" r="3" fill="#06E5C3" />
      <SvgText x="312" y="40" fill="#5EEAD4" fontSize="8.3" fontWeight="700" textAnchor="middle">ReLU′ = 1</SvgText>

      {/* Sigmoid'(z) = σ(z)(1-σ(z)): low bell peaking at 0.25 at z=0, vanishing to 0 at tails */}
      <Path
        d="M 202 118 C 232 117, 254 98, 272 98 C 290 98, 312 117, 340 118"
        fill="url(#tbAmberFill)"
        stroke="#F59E0B"
        strokeWidth="2.2"
      />
      <Circle cx="272" cy="98" r="3" fill="#F59E0B" />
      <SvgText x="316" y="84" fill="#FDE68A" fontSize="8.2" fontWeight="700" textAnchor="middle">σ′ ≤ 0.25</SvgText>
      <SvgText x="318" y="96" fill="#FB7185" fontSize="7.6" textAnchor="middle">vanishes → 0</SvgText>

      {/* Bottom concise label */}
      <SvgText x="180" y="158" fill="#CBD5E1" fontSize="8.6" textAnchor="middle">
        Sigmoid′ ≤ 0.25 shrinks gradients (0.25¹⁰ ≈ 10⁻⁶) · ReLU′ = 1 for z &gt; 0
      </SvgText>
    </Svg>
  );
}

/* 2. CNN 2D CONVOLUTION & RECEPTIVE FIELD */
function CnnConvolutionSvg() {
  const inCells = [
    [1, 0, 2, 1],
    [0, 3, 1, 2],
    [2, 1, 0, 1],
    [1, 2, 1, 0],
  ];
  const kernel = [
    [1, 0],
    [-1, 1],
  ];
  const outCells = [
    [4, 0, 3],
    [0, 4, 1],
    [1, 0, 1],
  ];
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      <SvgText x="68" y="21" fill="#7DD3FC" fontSize="8.5" fontWeight="700" textAnchor="middle">INPUT (4×4)</SvgText>
      <SvgText x="182" y="21" fill="#FBBF24" fontSize="8.5" fontWeight="700" textAnchor="middle">KERNEL K (2×2)</SvgText>
      <SvgText x="296" y="21" fill="#5EEAD4" fontSize="8.5" fontWeight="700" textAnchor="middle">FEATURE MAP (3×3)</SvgText>

      {/* Input 4x4 grid */}
      {inCells.map((row, r) =>
        row.map((v, c) => {
          const inWindow = r < 2 && c < 2;
          return (
            <G key={`in_${r}_${c}`}>
              <Rect
                x={20 + c * 24}
                y={34 + r * 24}
                width="22"
                height="22"
                rx="4"
                fill={inWindow ? 'rgba(6, 229, 195, 0.22)' : '#101829'}
                stroke={inWindow ? '#06E5C3' : '#1E293B'}
                strokeWidth={inWindow ? 1.5 : 1}
              />
              <SvgText x={31 + c * 24} y={49 + r * 24} fill={inWindow ? '#F8FAFC' : '#94A3B8'} fontSize="10.5" fontWeight="700" textAnchor="middle">
                {v}
              </SvgText>
            </G>
          );
        })
      )}
      {/* Receptive field outer glow box */}
      <Rect x="18.5" y="32.5" width="49" height="49" rx="5" fill="none" stroke="#06E5C3" strokeWidth="2" />

      {/* Convolution operator ⊛ */}
      <SvgText x="132" y="86" fill="#94A3B8" fontSize="16" fontWeight="700" textAnchor="middle">*</SvgText>

      {/* Kernel 2x2 grid */}
      {kernel.map((row, r) =>
        row.map((v, c) => (
          <G key={`k_${r}_${c}`}>
            <Rect
              x={156 + c * 26}
              y={56 + r * 26}
              width="24"
              height="24"
              rx="5"
              fill="rgba(245, 158, 11, 0.16)"
              stroke="#F59E0B"
              strokeWidth="1.4"
            />
            <SvgText x={168 + c * 26} y={72 + r * 26} fill="#FDE68A" fontSize="10.5" fontWeight="700" textAnchor="middle">
              {v}
            </SvgText>
          </G>
        ))
      )}

      {/* Projection lines from receptive field -> output cell */}
      <Path d="M 68 33 L 260 44" stroke="#06E5C3" strokeWidth="1" strokeDasharray="3,3" opacity="0.55" />
      <Path d="M 68 81 L 260 68" stroke="#06E5C3" strokeWidth="1" strokeDasharray="3,3" opacity="0.55" />
      <Line x1="216" y1="82" x2="248" y2="82" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#tbArrowCyan)" />

      {/* Output 3x3 Feature Map */}
      {outCells.map((row, r) =>
        row.map((v, c) => {
          const active = r === 0 && c === 0;
          return (
            <G key={`out_${r}_${c}`}>
              <Rect
                x={260 + c * 24}
                y={44 + r * 24}
                width="22"
                height="22"
                rx="4"
                fill={active ? 'rgba(139, 92, 246, 0.34)' : '#101829'}
                stroke={active ? '#A78BFA' : '#1E293B'}
                strokeWidth={active ? 1.8 : 1}
              />
              <SvgText x={271 + c * 24} y={59 + r * 24} fill={active ? '#FFFFFF' : '#94A3B8'} fontSize="10.5" fontWeight="700" textAnchor="middle">
                {v}
              </SvgText>
            </G>
          );
        })
      )}

      {/* Worked dot-product callout */}
      <SvgText x="180" y="156" fill="#CBD5E1" fontSize="8.8" textAnchor="middle">
        Patch dot product: 1·1 + 0·0 + 0·(−1) + 3·1 = 4 (shared kernel)
      </SvgText>
    </Svg>
  );
}

/* 3. TRANSFORMER SCALED DOT-PRODUCT ATTENTION */
function TransformerAttentionSvg() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      {/* Q, K, V blocks on left */}
      {[
        { y: 24, lbl: 'Q', sub: 'Query', fill: '#0E293B', stroke: '#38BDF8', txt: '#7DD3FC' },
        { y: 70, lbl: 'K', sub: 'Key', fill: '#1B1536', stroke: '#A78BFA', txt: '#DDD6FE' },
        { y: 116, lbl: 'V', sub: 'Value', fill: '#0A2925', stroke: '#06E5C3', txt: '#5EEAD4' },
      ].map((b) => (
        <G key={b.lbl}>
          <Rect x="16" y={b.y} width="46" height="34" rx="7" fill={b.fill} stroke={b.stroke} strokeWidth="1.5" />
          <SvgText x="39" y={b.y + 16} fill={b.txt} fontSize="13" fontFamily={MATH_FONT} fontWeight="700" textAnchor="middle">{b.lbl}</SvgText>
          <SvgText x="39" y={b.y + 28} fill="#94A3B8" fontSize="7.8" textAnchor="middle">{b.sub}</SvgText>
        </G>
      ))}

      {/* Arrows Q & K -> MatMul */}
      <Path d="M 62 41 L 88 55" stroke="#38BDF8" strokeWidth="1.5" markerEnd="url(#tbArrowCyan)" />
      <Path d="M 62 87 L 88 73" stroke="#A78BFA" strokeWidth="1.5" markerEnd="url(#tbArrowViolet)" />

      {/* MatMul Q K^T */}
      <Rect x="92" y="42" width="58" height="44" rx="8" fill="#111C33" stroke="#38BDF8" strokeWidth="1.5" />
      <SvgText x="121" y="61" fill="#F8FAFC" fontSize="11.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">Q · Kᵀ</SvgText>
      <SvgText x="121" y="75" fill="#7DD3FC" fontSize="8" textAnchor="middle">Similarity</SvgText>

      {/* Arrow -> Scale */}
      <Line x1="150" y1="64" x2="167" y2="64" stroke="#94A3B8" strokeWidth="1.5" markerEnd="url(#tbArrowSlate)" />

      {/* Scale 1/sqrt(dk) */}
      <Rect x="171" y="42" width="52" height="44" rx="8" fill="#1C1508" stroke="#F59E0B" strokeWidth="1.5" />
      <SvgText x="197" y="60" fill="#FDE68A" fontSize="10.5" fontFamily={MATH_FONT} textAnchor="middle">÷ √dₖ</SvgText>
      <SvgText x="197" y="75" fill="#FBBF24" fontSize="7.8" textAnchor="middle">Scale</SvgText>

      {/* Arrow -> Softmax */}
      <Line x1="223" y1="64" x2="240" y2="64" stroke="#FBBF24" strokeWidth="1.5" markerEnd="url(#tbArrowAmber)" />

      {/* Softmax Weights Mini-Bar */}
      <Rect x="244" y="38" width="56" height="52" rx="8" fill="#1A1332" stroke="#A78BFA" strokeWidth="1.5" />
      <SvgText x="272" y="53" fill="#DDD6FE" fontSize="8.8" fontWeight="700" textAnchor="middle">Softmax</SvgText>
      {/* Mini probability distribution bars */}
      <Rect x="252" y="72" width="8" height="12" rx="1.5" fill="#334155" />
      <Rect x="263" y="60" width="8" height="24" rx="1.5" fill="#06E5C3" />
      <Rect x="274" y="67" width="8" height="17" rx="1.5" fill="#8B5CF6" />
      <Rect x="285" y="77" width="8" height="7" rx="1.5" fill="#334155" />

      {/* V bypass line to Weighted Sum ⊗ */}
      <Path d="M 62 133 L 260 133" stroke="#06E5C3" strokeWidth="1.7" markerEnd="url(#tbArrowCyan)" />
      {/* Softmax down into Weighted Sum ⊗ */}
      <Line x1="272" y1="90" x2="272" y2="117" stroke="#A78BFA" strokeWidth="1.6" markerEnd="url(#tbArrowViolet)" />

      {/* Weighted Sum Circle */}
      <Circle cx="272" cy="133" r="14" fill="#0E2930" stroke="#06E5C3" strokeWidth="1.8" />
      <SvgText x="272" y="138" fill="#5EEAD4" fontSize="14" fontWeight="700" textAnchor="middle">×</SvgText>

      {/* Final Context Output */}
      <Line x1="286" y1="133" x2="306" y2="133" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#tbArrowCyan)" />
      <Rect x="310" y="114" width="38" height="38" rx="8" fill="#0A2925" stroke="#10B981" strokeWidth="1.7" />
      <SvgText x="329" y="131" fill="#6EE7B7" fontSize="11.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">Z</SvgText>
      <SvgText x="329" y="143" fill="#94A3B8" fontSize="7.3" textAnchor="middle">Context</SvgText>

      <SvgText x="180" y="158" fill="#94A3B8" fontSize="8.6" textAnchor="middle">
        Scaling by 1/√dₖ prevents Softmax saturation on large dims
      </SvgText>
    </Svg>
  );
}

/* 4. RESNET RESIDUAL SKIP CONNECTION */
function ResnetSkipSvg() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      {/* Input x */}
      <Circle cx="32" cy="108" r="15" fill="#0F1A2E" stroke="#38BDF8" strokeWidth="1.6" />
      <SvgText x="32" y="112" fill="#7DD3FC" fontSize="13" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">x</SvgText>

      {/* Main residual branch F(x) */}
      <Line x1="47" y1="108" x2="66" y2="108" stroke="#94A3B8" strokeWidth="1.6" markerEnd="url(#tbArrowSlate)" />
      <Rect x="70" y="88" width="76" height="40" rx="8" fill="#131B2E" stroke="#8B5CF6" strokeWidth="1.5" />
      <SvgText x="108" y="104" fill="#F8FAFC" fontSize="8.6" fontWeight="700" textAnchor="middle">Weight + Norm</SvgText>
      <SvgText x="108" y="118" fill="#C4B5FD" fontSize="8.3" textAnchor="middle">ReLU(W₁x)</SvgText>

      <Line x1="146" y1="108" x2="162" y2="108" stroke="#94A3B8" strokeWidth="1.6" markerEnd="url(#tbArrowSlate)" />
      <Rect x="166" y="88" width="68" height="40" rx="8" fill="#131B2E" stroke="#8B5CF6" strokeWidth="1.5" />
      <SvgText x="200" y="104" fill="#F8FAFC" fontSize="8.6" fontWeight="700" textAnchor="middle">Weight Layer</SvgText>
      <SvgText x="200" y="118" fill="#C4B5FD" fontSize="8.3" textAnchor="middle">W₂ · a₁</SvgText>

      <Line x1="234" y1="108" x2="256" y2="108" stroke="#A78BFA" strokeWidth="1.6" markerEnd="url(#tbArrowViolet)" />
      <SvgText x="245" y="100" fill="#C4B5FD" fontSize="9" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">F(x)</SvgText>

      {/* Curved Identity Skip Highway arching cleanly over top */}
      <Path
        d="M 55 108 C 55 34, 275 34, 275 88"
        fill="none"
        stroke="#06E5C3"
        strokeWidth="2.4"
        markerEnd="url(#tbArrowCyan)"
      />
      <Rect x="105" y="25" width="136" height="22" rx="6" fill="#082422" stroke="#06E5C3" strokeWidth="1.2" />
      <SvgText x="173" y="39.5" fill="#5EEAD4" fontSize="9.5" fontWeight="700" textAnchor="middle">Identity Skip Highway (+x)</SvgText>

      {/* Addition Circle ⊕ */}
      <Circle cx="275" cy="108" r="16" fill="#0A2825" stroke="#06E5C3" strokeWidth="2" />
      <SvgText x="275" y="114" fill="#5EEAD4" fontSize="18" fontWeight="700" textAnchor="middle">+</SvgText>

      {/* Final output H(x) */}
      <Line x1="291" y1="108" x2="309" y2="108" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#tbArrowCyan)" />
      <Rect x="313" y="90" width="36" height="36" rx="8" fill="#0E2925" stroke="#10B981" strokeWidth="1.6" />
      <SvgText x="331" y="112" fill="#6EE7B7" fontSize="11.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">H(x)</SvgText>

      {/* Backprop gradient highway callout */}
      <SvgText x="180" y="156" fill="#94A3B8" fontSize="8.8" textAnchor="middle">
        Backprop: ∂H/∂x = ∂F/∂x + 1 (the +1 path prevents vanishing gradients)
      </SvgText>
    </Svg>
  );
}

/* 5. LSTM GATED RECURRENT CELL */
function RnnLstmCellSvg() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      {/* Outer Cell Boundary */}
      <Rect x="54" y="24" width="252" height="114" rx="12" fill="#0B1324" stroke="#334155" strokeWidth="1.3" strokeDasharray="4,3" />

      {/* Top Cell State Highway c_{t-1} -> c_t */}
      <Line x1="16" y1="46" x2="338" y2="46" stroke="#06E5C3" strokeWidth="2.4" markerEnd="url(#tbArrowCyan)" />
      <SvgText x="30" y="38" fill="#5EEAD4" fontSize="10.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">cₜ₋₁</SvgText>
      <SvgText x="334" y="38" fill="#5EEAD4" fontSize="10.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">cₜ</SvgText>
      <SvgText x="180" y="35" fill="#5EEAD4" fontSize="8" fontWeight="700" textAnchor="middle">CELL STATE MEMORY HIGHWAY</SvgText>

      {/* Forget Gate (×) */}
      <Circle cx="110" cy="46" r="10" fill="#1F1218" stroke="#FB7185" strokeWidth="1.6" />
      <SvgText x="110" y="50" fill="#FDA4AF" fontSize="12" fontWeight="700" textAnchor="middle">×</SvgText>
      <Line x1="110" y1="90" x2="110" y2="58" stroke="#FB7185" strokeWidth="1.4" markerEnd="url(#tbArrowRose)" />
      <Rect x="91" y="90" width="38" height="24" rx="6" fill="#22101A" stroke="#FB7185" strokeWidth="1.3" />
      <SvgText x="110" y="106" fill="#FDA4AF" fontSize="10" fontWeight="700" textAnchor="middle">σ (fₜ)</SvgText>

      {/* Input Gate (+) */}
      <Circle cx="194" cy="46" r="10" fill="#0B2724" stroke="#06E5C3" strokeWidth="1.6" />
      <SvgText x="194" y="50.5" fill="#5EEAD4" fontSize="13" fontWeight="700" textAnchor="middle">+</SvgText>
      <Line x1="194" y1="90" x2="194" y2="58" stroke="#06E5C3" strokeWidth="1.4" markerEnd="url(#tbArrowCyan)" />
      <Rect x="164" y="90" width="60" height="24" rx="6" fill="#0E2528" stroke="#06E5C3" strokeWidth="1.3" />
      <SvgText x="194" y="106" fill="#5EEAD4" fontSize="9.5" fontWeight="700" textAnchor="middle">iₜ ⊙ gₜ</SvgText>

      {/* Output Gate */}
      <Rect x="246" y="90" width="42" height="24" rx="6" fill="#1B1536" stroke="#A78BFA" strokeWidth="1.3" />
      <SvgText x="267" y="106" fill="#DDD6FE" fontSize="10" fontWeight="700" textAnchor="middle">σ (oₜ)</SvgText>
      <Line x1="288" y1="102" x2="338" y2="102" stroke="#A78BFA" strokeWidth="1.8" markerEnd="url(#tbArrowViolet)" />
      <SvgText x="334" y="94" fill="#DDD6FE" fontSize="10.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">hₜ</SvgText>

      {/* Bottom input bus h_{t-1} + x_t */}
      <Line x1="16" y1="126" x2="267" y2="126" stroke="#94A3B8" strokeWidth="1.5" />
      <Line x1="110" y1="126" x2="110" y2="114" stroke="#94A3B8" strokeWidth="1.3" />
      <Line x1="194" y1="126" x2="194" y2="114" stroke="#94A3B8" strokeWidth="1.3" />
      <Line x1="267" y1="126" x2="267" y2="114" stroke="#94A3B8" strokeWidth="1.3" />
      <SvgText x="30" y="122" fill="#CBD5E1" fontSize="10" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">hₜ₋₁</SvgText>
      <SvgText x="180" y="158" fill="#94A3B8" fontSize="8.6" textAnchor="middle">
        Forget (fₜ) erases stale state · Input (iₜ) writes · Output (oₜ) reads
      </SvgText>
    </Svg>
  );
}

/* 6. GRADIENT DESCENT LOSS LANDSCAPE */
function GradientDescentSvg() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      {/* Coordinate Axes */}
      <Line x1="40" y1="142" x2="338" y2="142" stroke="#475569" strokeWidth="1.3" markerEnd="url(#tbArrowSlate)" />
      <Line x1="40" y1="142" x2="40" y2="20" stroke="#475569" strokeWidth="1.3" markerEnd="url(#tbArrowSlate)" />
      <SvgText x="342" y="146" fill="#94A3B8" fontSize="11" fontFamily={MATH_FONT} fontStyle="italic">θ</SvgText>
      <SvgText x="24" y="26" fill="#94A3B8" fontSize="10.5" fontFamily={MATH_FONT} fontStyle="italic">L(θ)</SvgText>

      {/* Smooth convex parabola L(θ) */}
      <Path
        d="M 56 32 Q 186 226 318 32"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2.4"
      />

      {/* Tangent slope line at θ₀ */}
      <Line x1="60" y1="42" x2="122" y2="118" stroke="#FBBF24" strokeWidth="1.3" strokeDasharray="3,2.5" />
      <SvgText x="112" y="48" fill="#FDE68A" fontSize="8.8" fontWeight="700">Slope ∇L(θ₀) &lt; 0</SvgText>

      {/* Converging Gradient Descent steps on left side */}
      <Circle cx="82" cy="68" r="4.5" fill="#06E5C3" />
      <Path d="M 86 73 Q 112 88 124 103" fill="none" stroke="#06E5C3" strokeWidth="1.7" markerEnd="url(#tbArrowCyan)" />
      <Circle cx="129" cy="108" r="4.2" fill="#06E5C3" />
      <Path d="M 134 112 Q 154 123 176 127" fill="none" stroke="#06E5C3" strokeWidth="1.7" markerEnd="url(#tbArrowCyan)" />

      {/* Global Minimum θ* */}
      <Circle cx="187" cy="129" r="5.5" fill="#10B981" stroke="#ECFDF5" strokeWidth="1.5" />
      <Line x1="187" y1="135" x2="187" y2="146" stroke="#10B981" strokeWidth="1.2" strokeDasharray="2,2" />
      <SvgText x="187" y="159" fill="#6EE7B7" fontSize="10.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">θ* (min)</SvgText>

      {/* Overshooting huge LR zig-zag on right side */}
      <Path d="M 284 74 L 222 119 L 298 54" fill="none" stroke="#FB7185" strokeWidth="1.5" strokeDasharray="4,3" markerEnd="url(#tbArrowRose)" />
      <Rect x="234" y="25" width="96" height="19" rx="5" fill="#22101A" stroke="#FB7185" strokeWidth="1" />
      <SvgText x="282" y="37.5" fill="#FDA4AF" fontSize="8.2" fontWeight="700" textAnchor="middle">η too high → diverges</SvgText>

      <SvgText x="96" y="159" fill="#5EEAD4" fontSize="8.8" fontWeight="700" textAnchor="middle">Step −η∇L</SvgText>
    </Svg>
  );
}

/* 7. SVM MAXIMUM MARGIN HYPERPLANE */
function SvmMarginSvg() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      {/* Axes */}
      <Line x1="28" y1="148" x2="338" y2="148" stroke="#334155" strokeWidth="1.2" />
      <Line x1="28" y1="148" x2="28" y2="18" stroke="#334155" strokeWidth="1.2" />
      <SvgText x="342" y="151" fill="#94A3B8" fontSize="10" fontFamily={MATH_FONT} fontStyle="italic">x₁</SvgText>
      <SvgText x="16" y="24" fill="#94A3B8" fontSize="10" fontFamily={MATH_FONT} fontStyle="italic">x₂</SvgText>

      {/* Shaded margin corridor */}
      <Polygon points="84,148 214,18 282,18 152,148" fill="rgba(6, 229, 195, 0.09)" />

      {/* Dashed Margin Gutters w·x + b = +1 and -1 */}
      <Line x1="84" y1="148" x2="214" y2="18" stroke="#38BDF8" strokeWidth="1.3" strokeDasharray="4,3" />
      <Line x1="152" y1="148" x2="282" y2="18" stroke="#FB7185" strokeWidth="1.3" strokeDasharray="4,3" />

      {/* Optimal Hyperplane w·x + b = 0 */}
      <Line x1="118" y1="148" x2="248" y2="18" stroke="#06E5C3" strokeWidth="2.4" />
      <SvgText x="256" y="34" fill="#5EEAD4" fontSize="9.5" fontFamily={MATH_FONT} fontStyle="italic">w·x + b = 0</SvgText>

      {/* Margin width double arrow 2 / ||w|| */}
      <Line x1="154" y1="78" x2="188" y2="112" stroke="#FBBF24" strokeWidth="1.6" markerStart="url(#tbArrowAmber)" markerEnd="url(#tbArrowAmber)" />
      <Rect x="168" y="84" width="60" height="18" rx="5" fill="#1C1508" stroke="#FBBF24" strokeWidth="1" />
      <SvgText x="198" y="96" fill="#FDE68A" fontSize="8.8" fontWeight="700" textAnchor="middle">Margin 2/‖w‖</SvgText>

      {/* Class +1 points (Cyan circles) */}
      {[
        [64, 52],
        [92, 42],
        [74, 86],
        [108, 66],
        [52, 108],
      ].map(([cx, cy], i) => (
        <Circle key={`p_${i}`} cx={cx} cy={cy} r="5" fill="#38BDF8" />
      ))}
      {/* Support Vector (+1) with gold halo */}
      <Circle cx="134" cy="98" r="9.5" fill="none" stroke="#FBBF24" strokeWidth="1.6" />
      <Circle cx="134" cy="98" r="5" fill="#38BDF8" />

      {/* Class -1 points (Rose squares) */}
      {[
        [258, 122],
        [292, 92],
        [308, 128],
        [274, 68],
        [226, 134],
      ].map(([cx, cy], i) => (
        <Rect key={`n_${i}`} x={cx! - 4.5} y={cy! - 4.5} width="9" height="9" rx="2" fill="#FB7185" />
      ))}
      {/* Support Vector (-1) with gold halo */}
      <Circle cx="236" cy="64" r="9.5" fill="none" stroke="#FBBF24" strokeWidth="1.6" />
      <Rect x="231.5" y="59.5" width="9" height="9" rx="2" fill="#FB7185" />

      <SvgText x="180" y="162" fill="#94A3B8" fontSize="8.4" textAnchor="middle">
        Circled Support Vectors anchor the hyperplane & maximize 2/‖w‖
      </SvgText>
    </Svg>
  );
}

/* 8. NORMAL / GAUSSIAN BELL CURVE & HYPOTHESIS TAIL */
function NormalDistributionSvg() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      {/* ±1σ Shaded 68.2% central area */}
      <Path
        d="M 134 134 L 134 72 C 152 44, 166 28, 180 28 C 194 28, 208 44, 226 72 L 226 134 Z"
        fill="url(#tbCyanFill)"
      />
      {/* Right α/2 rejection tail */}
      <Path
        d="M 270 134 L 270 120 C 288 128, 306 132, 332 134 Z"
        fill="rgba(244, 63, 94, 0.42)"
      />
      {/* Left α/2 rejection tail */}
      <Path
        d="M 28 134 C 54 132, 72 128, 90 120 L 90 134 Z"
        fill="rgba(244, 63, 94, 0.42)"
      />

      {/* Smooth Gaussian Bell Curve */}
      <Path
        d="M 28 134 C 72 133, 102 122, 134 72 C 152 44, 166 28, 180 28 C 194 28, 208 44, 226 72 C 258 122, 288 133, 332 134"
        fill="none"
        stroke="#06E5C3"
        strokeWidth="2.4"
      />

      {/* Base axis */}
      <Line x1="22" y1="134" x2="338" y2="134" stroke="#475569" strokeWidth="1.3" />

      {/* Mean μ and ±1σ, ±2σ ticks */}
      <Line x1="180" y1="28" x2="180" y2="138" stroke="#F8FAFC" strokeWidth="1.2" strokeDasharray="3,2.5" />
      <Line x1="134" y1="72" x2="134" y2="138" stroke="#06E5C3" strokeWidth="1" strokeDasharray="2,2" />
      <Line x1="226" y1="72" x2="226" y2="138" stroke="#06E5C3" strokeWidth="1" strokeDasharray="2,2" />
      <Line x1="90" y1="120" x2="90" y2="138" stroke="#FB7185" strokeWidth="1" />
      <Line x1="270" y1="120" x2="270" y2="138" stroke="#FB7185" strokeWidth="1" />

      <SvgText x="180" y="151" fill="#F8FAFC" fontSize="10.5" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="middle">μ</SvgText>
      <SvgText x="134" y="151" fill="#5EEAD4" fontSize="9.5" fontFamily={MATH_FONT} textAnchor="middle">−1σ</SvgText>
      <SvgText x="226" y="151" fill="#5EEAD4" fontSize="9.5" fontFamily={MATH_FONT} textAnchor="middle">+1σ</SvgText>
      <SvgText x="90" y="151" fill="#FDA4AF" fontSize="9.5" fontFamily={MATH_FONT} textAnchor="middle">−2σ</SvgText>
      <SvgText x="270" y="151" fill="#FDA4AF" fontSize="9.5" fontFamily={MATH_FONT} textAnchor="middle">+2σ</SvgText>

      {/* Callout badges */}
      <SvgText x="180" y="96" fill="#ECFDF5" fontSize="11.5" fontWeight="700" textAnchor="middle">68.2%</SvgText>
      <SvgText x="180" y="110" fill="#94A3B8" fontSize="8.5" textAnchor="middle">95.4% within ±2σ</SvgText>
      <SvgText x="304" y="115" fill="#FDA4AF" fontSize="8.8" fontWeight="700" textAnchor="middle">α/2 = 2.5%</SvgText>
      <SvgText x="56" y="115" fill="#FDA4AF" fontSize="8.8" fontWeight="700" textAnchor="middle">α/2 = 2.5%</SvgText>
    </Svg>
  );
}

/* 9. BAYESIAN PRIOR × LIKELIHOOD -> POSTERIOR CURVES */
function BayesUpdateSvg() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      <Line x1="26" y1="138" x2="338" y2="138" stroke="#475569" strokeWidth="1.3" />
      <SvgText x="334" y="153" fill="#94A3B8" fontSize="10" fontFamily={MATH_FONT} fontStyle="italic" textAnchor="end">Parameter θ</SvgText>

      {/* Prior P(θ) — broad dashed slate curve */}
      <Path
        d="M 32 138 C 66 136, 94 74, 124 74 C 154 74, 182 136, 224 138"
        fill="none"
        stroke="#94A3B8"
        strokeWidth="2"
        strokeDasharray="5,3"
      />
      <SvgText x="96" y="64" fill="#CBD5E1" fontSize="9.2" fontWeight="700" textAnchor="middle">Prior P(θ)</SvgText>

      {/* Likelihood P(D|θ) — right violet curve */}
      <Path
        d="M 156 138 C 198 136, 232 54, 260 54 C 288 54, 314 136, 336 138"
        fill="url(#tbVioletFill)"
        stroke="#A78BFA"
        strokeWidth="2"
      />
      <SvgText x="276" y="44" fill="#DDD6FE" fontSize="9.2" fontWeight="700" textAnchor="middle">Likelihood P(D|θ)</SvgText>

      {/* Posterior P(θ|D) — sharper cyan peak between them */}
      <Path
        d="M 116 138 C 154 136, 178 34, 202 34 C 226 34, 248 136, 286 138 Z"
        fill="url(#tbCyanFill)"
      />
      <Path
        d="M 116 138 C 154 136, 178 34, 202 34 C 226 34, 248 136, 286 138"
        fill="none"
        stroke="#06E5C3"
        strokeWidth="2.5"
      />
      <SvgText x="202" y="24" fill="#5EEAD4" fontSize="9.8" fontWeight="700" textAnchor="middle">Posterior P(θ|D)</SvgText>

      {/* Belief shift arrow */}
      <Path d="M 130 92 Q 162 82 186 86" fill="none" stroke="#FBBF24" strokeWidth="1.5" markerEnd="url(#tbArrowAmber)" />
      <SvgText x="180" y="158" fill="#94A3B8" fontSize="8.6" textAnchor="middle">
        Data likelihood shifts the prior & narrows posterior variance
      </SvgText>
    </Svg>
  );
}

/* 10. DECISION TREE IMPURITY SPLIT */
function DecisionTreeSvg() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      {/* Root Node */}
      <Rect x="116" y="16" width="128" height="38" rx="9" fill="#131C31" stroke="#38BDF8" strokeWidth="1.7" />
      <SvgText x="180" y="33" fill="#F8FAFC" fontSize="10.5" fontWeight="700" textAnchor="middle">Income ≤ $65k ?</SvgText>
      <SvgText x="180" y="47" fill="#7DD3FC" fontSize="8.5" textAnchor="middle">n = 100 · Gini = 0.50</SvgText>

      {/* Branches */}
      <Line x1="150" y1="54" x2="94" y2="96" stroke="#06E5C3" strokeWidth="1.7" markerEnd="url(#tbArrowCyan)" />
      <Line x1="210" y1="54" x2="266" y2="96" stroke="#A78BFA" strokeWidth="1.7" markerEnd="url(#tbArrowViolet)" />

      <Rect x="84" y="64" width="34" height="15" rx="4" fill="#082422" stroke="#06E5C3" strokeWidth="0.9" />
      <SvgText x="101" y="74.5" fill="#5EEAD4" fontSize="8.5" fontWeight="700" textAnchor="middle">True</SvgText>

      <Rect x="242" y="64" width="36" height="15" rx="4" fill="#1A1332" stroke="#A78BFA" strokeWidth="0.9" />
      <SvgText x="260" y="74.5" fill="#DDD6FE" fontSize="8.5" fontWeight="700" textAnchor="middle">False</SvgText>

      {/* Left Pure Leaf */}
      <Rect x="28" y="99" width="132" height="44" rx="9" fill="#092420" stroke="#10B981" strokeWidth="1.6" />
      <SvgText x="94" y="117" fill="#6EE7B7" fontSize="10" fontWeight="700" textAnchor="middle">Leaf: Class A (46 / 50)</SvgText>
      <SvgText x="94" y="133" fill="#A7F3D0" fontSize="8.8" textAnchor="middle">Gini = 0.15 (Pure)</SvgText>

      {/* Right Pure Leaf */}
      <Rect x="200" y="99" width="132" height="44" rx="9" fill="#1B1330" stroke="#A78BFA" strokeWidth="1.6" />
      <SvgText x="266" y="117" fill="#DDD6FE" fontSize="10" fontWeight="700" textAnchor="middle">Leaf: Class B (48 / 50)</SvgText>
      <SvgText x="266" y="133" fill="#C4B5FD" fontSize="8.8" textAnchor="middle">Gini = 0.08 (Pure)</SvgText>

      <SvgText x="180" y="160" fill="#FDE68A" fontSize="9" fontWeight="700" textAnchor="middle">
        Impurity Drop ΔGini = 0.50 − (0.5·0.15 + 0.5·0.08) = +0.385
      </SvgText>
    </Svg>
  );
}

/* 11. BIAS-VARIANCE BULLSEYE TARGETS */
function BiasVarianceSvg() {
  const targets = [
    {
      cx: 60,
      title: 'Low Bias',
      sub: 'Low Var',
      accent: '#10B981',
      dots: [[58, 76], [62, 79], [60, 73], [56, 80], [63, 75]],
    },
    {
      cx: 180,
      title: 'High Bias',
      sub: 'Underfit',
      accent: '#F59E0B',
      dots: [[196, 56], [201, 60], [193, 62], [199, 54], [194, 58]],
    },
    {
      cx: 300,
      title: 'High Var',
      sub: 'Overfit',
      accent: '#FB7185',
      dots: [[278, 56], [322, 62], [284, 96], [318, 92], [302, 48]],
    },
  ];
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      {targets.map((t) => (
        <G key={t.title}>
          <Circle cx={t.cx} cy="78" r="38" fill="#0F172A" stroke="#334155" strokeWidth="1.2" />
          <Circle cx={t.cx} cy="78" r="24" fill="none" stroke="#334155" strokeWidth="1.1" />
          <Circle cx={t.cx} cy="78" r="10" fill={`${t.accent}26`} stroke={t.accent} strokeWidth="1.5" />
          {t.dots.map(([dx, dy], idx) => (
            <Circle key={idx} cx={dx} cy={dy} r="3.4" fill={t.accent} stroke="#080E1B" strokeWidth="0.8" />
          ))}
          <SvgText x={t.cx} y="133" fill={t.accent} fontSize="10" fontWeight="700" textAnchor="middle">{t.title}</SvgText>
          <SvgText x={t.cx} y="146" fill="#94A3B8" fontSize="8.5" textAnchor="middle">{t.sub}</SvgText>
        </G>
      ))}

      <SvgText x="180" y="162" fill="#CBD5E1" fontSize="8.4" textAnchor="middle">
        Center = target · Bias = offset · Variance = spread across sets
      </SvgText>
    </Svg>
  );
}

/* 12. AGENT REACT REASONING LOOP + CIRCUIT BREAKER */
function AgentReactLoopSvg() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 172" preserveAspectRatio="xMidYMid meet">
      <TextbookMarkers />
      <Rect x="4" y="4" width="352" height="164" rx="10" fill="#080E1B" stroke="#1E293B" strokeWidth="1" />

      {/* 3-Node Circular ReAct Cycle on Left/Center */}
      <Rect x="92" y="16" width="112" height="32" rx="8" fill="#131C31" stroke="#38BDF8" strokeWidth="1.6" />
      <SvgText x="148" y="31" fill="#7DD3FC" fontSize="10" fontWeight="700" textAnchor="middle">1. Thought (LLM)</SvgText>
      <SvgText x="148" y="42" fill="#94A3B8" fontSize="7.6" textAnchor="middle">Plan next tool call</SvgText>

      <Rect x="168" y="96" width="106" height="32" rx="8" fill="#092420" stroke="#06E5C3" strokeWidth="1.6" />
      <SvgText x="221" y="111" fill="#5EEAD4" fontSize="10" fontWeight="700" textAnchor="middle">2. Action (Tool)</SvgText>
      <SvgText x="221" y="122" fill="#94A3B8" fontSize="7.6" textAnchor="middle">JSON schema invoke</SvgText>

      <Rect x="22" y="96" width="114" height="32" rx="8" fill="#1A1332" stroke="#A78BFA" strokeWidth="1.6" />
      <SvgText x="79" y="111" fill="#DDD6FE" fontSize="10" fontWeight="700" textAnchor="middle">3. Observation</SvgText>
      <SvgText x="79" y="122" fill="#94A3B8" fontSize="7.6" textAnchor="middle">Append tool output</SvgText>

      {/* Curved Cycle Arrows */}
      <Path d="M 204 34 Q 232 54 224 92" fill="none" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#tbArrowCyan)" />
      <Line x1="168" y1="112" x2="140" y2="112" stroke="#A78BFA" strokeWidth="1.8" markerEnd="url(#tbArrowViolet)" />
      <Path d="M 74 96 Q 68 54 89 34" fill="none" stroke="#38BDF8" strokeWidth="1.8" markerEnd="url(#tbArrowCyan)" />

      {/* Center Step Budget Guard */}
      <Rect x="113" y="59" width="70" height="32" rx="16" fill="#1C1508" stroke="#F59E0B" strokeWidth="1.4" />
      <SvgText x="148" y="73" fill="#FDE68A" fontSize="8" fontWeight="700" textAnchor="middle">steps &lt; N</SvgText>
      <SvgText x="148" y="84" fill="#FBBF24" fontSize="7.2" textAnchor="middle">budget OK</SvgText>

      {/* Exit to Final Answer */}
      <Line x1="204" y1="30" x2="274" y2="30" stroke="#10B981" strokeWidth="1.8" markerEnd="url(#tbArrowCyan)" />
      <Rect x="278" y="14" width="68" height="36" rx="8" fill="#092920" stroke="#10B981" strokeWidth="1.6" />
      <SvgText x="312" y="30" fill="#6EE7B7" fontSize="9.5" fontWeight="700" textAnchor="middle">Final</SvgText>
      <SvgText x="312" y="42" fill="#A7F3D0" fontSize="8.5" textAnchor="middle">Answer</SvgText>

      <SvgText x="180" y="158" fill="#94A3B8" fontSize="8.6" textAnchor="middle">
        Bounded loop: Thought → Tool → Observation until solved or cap
      </SvgText>
    </Svg>
  );
}

function renderTemplateSvg(template: ConceptDiagramTemplate) {
  switch (template) {
    case 'perceptron-mlp':
      return <PerceptronMlpSvg />;
    case 'activation-functions':
      return <ActivationFunctionsSvg />;
    case 'cnn-convolution':
      return <CnnConvolutionSvg />;
    case 'transformer-attention':
      return <TransformerAttentionSvg />;
    case 'resnet-skip':
      return <ResnetSkipSvg />;
    case 'rnn-lstm-cell':
      return <RnnLstmCellSvg />;
    case 'gradient-descent':
      return <GradientDescentSvg />;
    case 'svm-margin':
      return <SvmMarginSvg />;
    case 'normal-distribution':
      return <NormalDistributionSvg />;
    case 'bayes-update':
      return <BayesUpdateSvg />;
    case 'decision-tree':
      return <DecisionTreeSvg />;
    case 'bias-variance':
      return <BiasVarianceSvg />;
    case 'agent-react-loop':
      return <AgentReactLoopSvg />;
    default:
      return renderExtendedDomainSvg(template) ?? <PerceptronMlpSvg />;
  }
}

export function ConceptDiagramView({
  spec,
  expanded,
  onExpand,
  hideCaption = false,
}: {
  spec: ConceptDiagramSpec;
  expanded: boolean;
  onExpand?: () => void;
  hideCaption?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const darkSurface = expanded || isDark;
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(
    spec.annotations?.[0]?.id ?? null
  );

  const selectedAnn = spec.annotations?.find((a) => a.id === selectedAnnId) ?? null;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: expanded ? '#0A0F1A' : colors.surface,
          borderColor: expanded ? '#1E293B' : colors.border,
        },
      ]}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          { borderBottomColor: expanded ? '#1E293B' : colors.borderSubtle },
        ]}
      >
        <View style={styles.titleRow}>
          <Sparkles size={13} color="#06E5C3" />
          <Text
            style={[styles.title, { color: darkSurface ? '#F8FAFC' : colors.text }]}
            numberOfLines={1}
          >
            {spec.title}
          </Text>
        </View>
        {onExpand ? (
          <Pressable
            onPress={onExpand}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Expand textbook diagram"
            style={[
              styles.expandPill,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Maximize2 size={11} color={colors.textSecondary} />
            <Text style={[styles.expandPillText, { color: colors.textSecondary }]}>Expand</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Drawn Vector Textbook Illustration Canvas */}
      <View style={[styles.svgStage, expanded ? styles.svgStageExpanded : styles.svgStageCompact]}>
        {renderTemplateSvg(spec.template)}
      </View>

      {/* Textbook Typeset Math Equation Band */}
      {spec.equation ? (
        <View
          style={[
            styles.equationBand,
            {
              backgroundColor: darkSurface ? '#0C1426' : '#F1F5F9',
              borderTopColor: darkSurface ? 'rgba(56, 189, 248, 0.24)' : colors.borderSubtle,
            },
          ]}
        >
          <MathEquation
            expression={spec.equation}
            size={expanded ? 16.5 : spec.equation.length > 44 ? 13 : 14.5}
            color={darkSurface ? '#F8FAFC' : '#0F172A'}
            accentColor={darkSurface ? '#5EEAD4' : '#0369A1'}
          />
          {spec.secondaryEquation && expanded ? (
            <MathEquation
              expression={spec.secondaryEquation}
              size={14}
              color={darkSurface ? '#CBD5E1' : '#334155'}
              accentColor={darkSurface ? '#C4B5FD' : '#6D28D9'}
              style={{ marginTop: 6 }}
            />
          ) : null}
        </View>
      ) : null}

      {/* Optional Interactive Callout Pills (visible in Expanded view or when no equation) */}
      {spec.annotations && spec.annotations.length > 0 && expanded ? (
        <View style={styles.annSection}>
          <View style={styles.annPillsRow}>
            {spec.annotations.map((ann) => {
              const active = ann.id === selectedAnnId;
              return (
                <Pressable
                  key={ann.id}
                  onPress={() => {
                    haptics.tick();
                    setSelectedAnnId(ann.id);
                  }}
                  style={[
                    styles.annPill,
                    {
                      backgroundColor: active ? 'rgba(6, 229, 195, 0.16)' : '#111827',
                      borderColor: active ? '#06E5C3' : '#1E293B',
                    },
                  ]}
                >
                  <Text style={[styles.annPillText, { color: active ? '#5EEAD4' : '#94A3B8' }]}>
                    {ann.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {selectedAnn ? (
            <RichText style={styles.annDetailText}>{selectedAnn.detail}</RichText>
          ) : null}
        </View>
      ) : null}

      {/* Concise Textbook Figure Caption */}
      {spec.caption && !hideCaption ? (
        <View
          style={[
            styles.captionBar,
            {
              backgroundColor: darkSurface ? 'rgba(16, 185, 129, 0.08)' : colors.surfaceMuted,
              borderTopColor: darkSurface ? 'rgba(16, 185, 129, 0.24)' : colors.borderSubtle,
            },
          ]}
        >
          <RichText
            style={[styles.captionText, { color: darkSurface ? '#CBD5E1' : colors.textSecondary }]}
            numberOfLines={expanded ? undefined : 2}
          >
            {spec.caption}
          </RichText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    flex: 1,
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
  },
  expandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  expandPillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10.5,
  },
  svgStage: {
    width: '100%',
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: '#060B15',
  },
  svgStageCompact: {
    height: 172,
  },
  svgStageExpanded: {
    height: 235,
  },
  equationBand: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  annSection: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#090F1E',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    gap: 8,
  },
  annPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  annPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  annPillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
  },
  annDetailText: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#E2E8F0',
  },
  captionBar: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderTopWidth: 1,
  },
  captionText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11.5,
    lineHeight: 16,
  },
});
