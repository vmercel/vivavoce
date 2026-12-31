import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Mic,
  ShieldAlert,
  Sparkles,
  Volume2,
} from 'lucide-react';

// ============================================================================
// 1. HERO INTERACTIVE: VOICE-FIRST BAR-RAISER & ARTICULATION SIMULATOR
// ============================================================================

interface DemoCandidate {
  id: 'buzzword' | 'slipped' | 'bar-raiser';
  label: string;
  rank: string;
  rankColor: string;
  techScore: number;
  commScore: number;
  wpm: number;
  fillers: number;
  transcript: string;
  guardrailBanner: string;
  claims: Array<{ label: string; status: 'hit' | 'partial' | 'miss'; pts: string }>;
  slipNote?: string;
}

const DEMO_CANDIDATES: DemoCandidate[] = [
  {
    id: 'bar-raiser',
    label: 'Staff Bar-Raiser (96% S)',
    rank: 'S',
    rankColor: '#06E5C3',
    techScore: 96,
    commScore: 94,
    wpm: 142,
    fillers: 0,
    transcript:
      'In SQLAlchemy, lazy-loading order.items inside the loop triggers 1 parent query plus N per-order round trips (480ms P99). Replace it with selectinload or joinedload(Order.items) to eager-load in a single round trip (~18ms) and verify row counts in EXPLAIN ANALYZE.',
    guardrailBanner: 'All 9 Anti-Leniency Guardrails Passed · S-Rank Delivery Gate Cleared (94%)',
    claims: [
      { label: 'Root Cause: 1+N serial lazy-load round trips', status: 'hit', pts: '45/45' },
      { label: 'Fix: joinedload / selectinload eager fetch', status: 'hit', pts: '40/40' },
      { label: 'Depth: EXPLAIN ANALYZE + 27× latency delta', status: 'hit', pts: '11/15' },
    ],
  },
  {
    id: 'slipped',
    label: 'Articulation Slip (52% D)',
    rank: 'D',
    rankColor: '#F59E0B',
    techScore: 52,
    commScore: 58,
    wpm: 184,
    fillers: 5,
    transcript:
      'Um, so like, the sequel alchemy loop is basically doing, uh, lazy loads with joint load or select in load, you know, so it gets slow on the database.',
    guardrailBanner:
      'Guardrail #9 Clarity Penalty (-6 pts) · STT Articulation Slip Detected ("joint load" → "joinedload")',
    claims: [
      { label: 'Root Cause: 1+N serial lazy-load round trips', status: 'partial', pts: '24/45' },
      { label: 'Fix: joinedload / selectinload eager fetch', status: 'partial', pts: '22/45' },
      { label: 'Depth: EXPLAIN ANALYZE + 27× latency delta', status: 'miss', pts: '0/15' },
    ],
    slipNote: 'Detected STT slurring: "sequel alchemy" instead of SQLAlchemy, "joint load" instead of joinedload. Slow down from 184 WPM to 130-155 WPM.',
  },
  {
    id: 'buzzword',
    label: 'Buzzword Soup (28% F)',
    rank: 'F',
    rankColor: '#F43F5E',
    techScore: 28,
    commScore: 46,
    wpm: 108,
    fillers: 4,
    transcript:
      'Um we should basically add microservices caching and scale Kubernetes horizontally so the ORM database query is more optimized and faster.',
    guardrailBanner:
      'Guardrail #2 Dual-Anchor Ceiling + Red Flag Cap (≤45%): Hand-waved ORM N+1 with generic scaling buzzwords',
    claims: [
      { label: 'Root Cause: 1+N serial lazy-load round trips', status: 'miss', pts: '0/45' },
      { label: 'Fix: joinedload / selectinload eager fetch', status: 'miss', pts: '0/40' },
      { label: 'Depth: EXPLAIN ANALYZE + 27× latency delta', status: 'miss', pts: '0/15' },
    ],
  },
];

const WAVE_HEIGHTS = [
  0.35, 0.72, 0.48, 0.94, 0.62, 0.85, 0.41, 0.96, 0.54, 0.78, 0.38, 0.88, 0.66, 0.92, 0.5, 0.74,
  0.42, 0.82, 0.58, 0.9, 0.46, 0.7, 0.36, 0.64,
];

export const VoiceBarRaiserSimulator: React.FC = () => {
  const [selectedId, setSelectedId] = useState<DemoCandidate['id']>('bar-raiser');
  const active = DEMO_CANDIDATES.find((c) => c.id === selectedId) ?? DEMO_CANDIDATES[0]!;

  return (
    <div className="glass-card diagram-card" style={{ borderColor: `${active.rankColor}55` }}>
      <div className="diagram-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: `${active.rankColor}1F`,
              border: `1px solid ${active.rankColor}55`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              animation: 'softPulse 2.4s infinite',
            }}
          >
            <Mic size={17} color={active.rankColor} />
          </div>
          <div>
            <p className="diagram-title">Live Bar-Raiser Voice & Articulation Engine</p>
            <p className="diagram-sub">Toggle candidate answers to see strict 9-Guardrail scoring</p>
          </div>
        </div>
        <span
          className="tag-pill"
          style={{
            background: `${active.rankColor}22`,
            color: active.rankColor,
            border: `1px solid ${active.rankColor}66`,
            fontSize: 12,
            padding: '4px 10px',
          }}
        >
          RANK {active.rank} · {active.techScore}%
        </span>
      </div>

      {/* Candidate Selector */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {DEMO_CANDIDATES.map((cand) => {
          const isSelected = cand.id === active.id;
          return (
            <button
              key={cand.id}
              type="button"
              onClick={() => setSelectedId(cand.id)}
              style={{
                flex: '1 1 auto',
                padding: '7px 10px',
                borderRadius: 10,
                border: `1px solid ${isSelected ? cand.rankColor : 'rgba(148,163,184,0.2)'}`,
                background: isSelected ? `${cand.rankColor}1A` : 'rgba(5,8,17,0.65)',
                color: isSelected ? cand.rankColor : '#94a3b8',
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {cand.label}
            </button>
          );
        })}
      </div>

      {/* Animated Audio Waveform */}
      <div className="wave-row" aria-hidden="true">
        <Volume2 size={15} color={active.rankColor} style={{ marginRight: 6, flexShrink: 0 }} />
        {WAVE_HEIGHTS.map((h, i) => (
          <div
            key={i}
            className="wave-bar"
            style={{
              background: `linear-gradient(180deg, ${active.rankColor}, #8b5cf6)`,
              animationDelay: `${(i % 8) * 0.11}s`,
              maxHeight: `${Math.round(h * 100)}%`,
            }}
          />
        ))}
        <span
          style={{
            marginLeft: 8,
            fontFamily: 'var(--font-mono)',
            fontSize: 11,
            color: '#94a3b8',
            flexShrink: 0,
          }}
        >
          {active.wpm} WPM
        </span>
      </div>

      {/* Spoken Transcript */}
      <div
        style={{
          padding: '12px 14px',
          borderRadius: 12,
          background: 'rgba(4,7,15,0.82)',
          border: '1px solid var(--border)',
          fontSize: 13,
          lineHeight: 1.55,
          color: '#e2e8f0',
        }}
      >
        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 10,
            color: 'var(--text-muted)',
            marginBottom: 5,
            textTransform: 'uppercase',
            letterSpacing: '0.07em',
          }}
        >
          Spoken Whisper-v3 Transcript
        </div>
        "{active.transcript}"
      </div>

      {/* Guardrail Verdict Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '9px 12px',
          borderRadius: 10,
          background: `${active.rankColor}14`,
          border: `1px solid ${active.rankColor}44`,
          fontSize: 12,
          color: active.rankColor,
          fontWeight: 600,
        }}
      >
        {active.id === 'bar-raiser' ? <CheckCircle2 size={15} /> : <ShieldAlert size={15} />}
        <span>{active.guardrailBanner}</span>
      </div>

      {/* Claim Rubric + Voice Delivery Breakdown */}
      <div style={{ display: 'grid', gap: 7 }}>
        {active.claims.map((claim) => {
          const cColor =
            claim.status === 'hit' ? '#10b981' : claim.status === 'partial' ? '#f59e0b' : '#f43f5e';
          return (
            <div
              key={claim.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '7px 11px',
                borderRadius: 9,
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(148,163,184,0.1)',
                fontSize: 12,
              }}
            >
              <span style={{ color: '#cbd5e1' }}>{claim.label}</span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  color: cColor,
                  flexShrink: 0,
                }}
              >
                {claim.pts}
              </span>
            </div>
          );
        })}
      </div>

      {/* Voice Communication Telemetry Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 8,
          paddingTop: 4,
        }}
      >
        <div className="stat-tile" style={{ padding: '9px 11px' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            TECHNICAL
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 700, color: active.rankColor }}>
            {active.techScore}%
          </div>
        </div>
        <div className="stat-tile" style={{ padding: '9px 11px' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            ARTICULATION
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 700, color: '#38bdf8' }}>
            {active.commScore}%
          </div>
        </div>
        <div className="stat-tile" style={{ padding: '9px 11px' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            FILLERS
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 700, color: active.fillers === 0 ? '#10b981' : '#f59e0b' }}>
            {active.fillers}
          </div>
        </div>
      </div>

      {active.slipNote ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            fontSize: 11.5,
            color: '#fcd34d',
            background: 'rgba(245,158,11,0.1)',
            border: '1px solid rgba(245,158,11,0.3)',
            borderRadius: 10,
            padding: '8px 10px',
          }}
        >
          <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{active.slipNote}</span>
        </div>
      ) : null}
    </div>
  );
};

// ============================================================================
// 2. HYPERREAL INTERACTIVE DIAGRAM A: BAD (480ms) ⇄ FIXED (18ms) TRACE WATERFALL
// ============================================================================

const BAD_SPANS = [
  { id: 's1', label: 'GET /api/orders', service: 'FastAPI', start: 0, dur: 480, color: '#f59e0b', detail: 'Handler blocked waiting on 1 + 40 serial ORM lazy queries.' },
  { id: 's2', label: 'SELECT * FROM orders LIMIT 40', service: 'PostgreSQL', start: 8, dur: 14, color: '#38bdf8', detail: '1 parent query returns 40 order rows (14ms).' },
  { id: 's3', label: 'SELECT * FROM items WHERE order_id=1', service: 'SQLAlchemy', start: 26, dur: 105, color: '#f43f5e', detail: 'Lazy-load round trips #1-#10 inside Python for-loop.' },
  { id: 's4', label: 'SELECT * FROM items WHERE order_id=11..25', service: 'SQLAlchemy', start: 138, dur: 155, color: '#f43f5e', detail: 'Pool checkout contention under concurrent traffic.' },
  { id: 's5', label: 'SELECT * FROM items WHERE order_id=26..40', service: 'SQLAlchemy', start: 300, dur: 170, color: '#f43f5e', detail: 'Tail latency explodes to 480ms P99.' },
];

const FIXED_SPANS = [
  { id: 'f1', label: 'GET /api/orders', service: 'FastAPI', start: 0, dur: 18, color: '#10b981', detail: 'Total handler latency drops 27× from 480ms to 18ms.' },
  { id: 'f2', label: 'SELECT orders + LEFT OUTER JOIN items', service: 'PostgreSQL', start: 3, dur: 11, color: '#06e5c3', detail: 'Single eager-loaded query via joinedload(Order.items).' },
  { id: 'f3', label: 'Pydantic v2 JSON serialization', service: 'FastAPI', start: 14, dur: 4, color: '#38bdf8', detail: 'Zero additional DB round trips during response render.' },
];

export const BadVsFixedTraceDiagram: React.FC = () => {
  const [mode, setMode] = useState<'bad' | 'fixed'>('bad');
  const [selectedSpan, setSelectedSpan] = useState<string>('s3');
  const spans = mode === 'bad' ? BAD_SPANS : FIXED_SPANS;
  const scaleMs = mode === 'bad' ? 480 : 480; // Keep identical 480ms scale so 27x speedup is visually visceral!
  const activeSpan = spans.find((s) => s.id === selectedSpan) ?? spans[1] ?? spans[0]!;

  return (
    <div className="glass-card diagram-card">
      <div className="diagram-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Activity size={19} color={mode === 'bad' ? '#f43f5e' : '#10b981'} />
          <div>
            <p className="diagram-title">Real Production Trace · Bad ⇄ Fixed</p>
            <p className="diagram-sub">SQLAlchemy N+1 Query Waterfall (1:1 480ms Scale)</p>
          </div>
        </div>
        <div className="segmented">
          <button
            type="button"
            className={mode === 'bad' ? 'active-bad' : ''}
            onClick={() => {
              setMode('bad');
              setSelectedSpan('s3');
            }}
          >
            ● Bad · 480ms
          </button>
          <button
            type="button"
            className={mode === 'fixed' ? 'active-good' : ''}
            onClick={() => {
              setMode('fixed');
              setSelectedSpan('f2');
            }}
          >
            ● Fixed · 18ms (27×)
          </button>
        </div>
      </div>

      {/* Concrete Bad vs Fixed Query Banner */}
      <div className="code-banner">
        <span className={`tag-pill ${mode === 'bad' ? 'tag-bad' : 'tag-good'}`}>
          {mode === 'bad' ? 'BAD' : 'FIX'}
        </span>
        <code style={{ color: mode === 'bad' ? '#fecdd3' : '#a7f3d0', whiteSpace: 'nowrap' }}>
          {mode === 'bad'
            ? 'orders = db.query(Order).all()  # triggers 1 + N lazy SELECTs'
            : 'orders = db.query(Order).options(joinedload(Order.items)).all()  # 1 JOIN'}
        </code>
      </div>

      {/* Timeline Axis */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontFamily: 'var(--font-mono)',
          fontSize: 10.5,
          color: 'var(--text-muted)',
          padding: '0 2px',
        }}
      >
        <span>0ms</span>
        <span>120ms</span>
        <span>240ms</span>
        <span>360ms</span>
        <span>480ms</span>
      </div>

      {/* Animated Span Waterfall */}
      <div style={{ display: 'grid', gap: 10 }}>
        {spans.map((span) => {
          const leftPct = (span.start / scaleMs) * 100;
          const widthPct = Math.max(3.5, (span.dur / scaleMs) * 100);
          const isSelected = activeSpan.id === span.id;
          return (
            <div
              key={span.id}
              onClick={() => setSelectedSpan(span.id)}
              style={{ cursor: 'pointer' }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 12,
                  marginBottom: 4,
                }}
              >
                <span style={{ color: isSelected ? '#fff' : '#cbd5e1', fontWeight: isSelected ? 700 : 500 }}>
                  {span.label}{' '}
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 10,
                      color: 'var(--text-muted)',
                      marginLeft: 4,
                    }}
                  >
                    [{span.service}]
                  </span>
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: span.color,
                  }}
                >
                  {span.dur}ms
                </span>
              </div>
              <div
                className="trace-track"
                style={{
                  borderColor: isSelected ? `${span.color}88` : 'rgba(148,163,184,0.1)',
                }}
              >
                <div
                  className="trace-bar"
                  style={{
                    left: `${leftPct}%`,
                    width: `${widthPct}%`,
                    background: `linear-gradient(90deg, ${span.color}, ${span.color}cc)`,
                    boxShadow: `0 0 14px ${span.color}55`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Span Forensic Callout */}
      <div
        style={{
          padding: '10px 13px',
          borderRadius: 12,
          background: mode === 'bad' ? 'rgba(244,63,94,0.09)' : 'rgba(16,185,129,0.1)',
          border: `1px solid ${mode === 'bad' ? 'rgba(244,63,94,0.3)' : 'rgba(16,185,129,0.35)'}`,
          fontSize: 12.5,
          color: mode === 'bad' ? '#fecdd3' : '#a7f3d0',
        }}
      >
        <strong style={{ fontFamily: 'var(--font-mono)', marginRight: 6 }}>
          [{activeSpan.service} · {activeSpan.dur}ms]
        </strong>
        {activeSpan.detail}
      </div>
    </div>
  );
};

// ============================================================================
// 3. HYPERREAL INTERACTIVE DIAGRAM B: ANIMATED PERCEPTRON & RELU/SIGMOID SVG
// ============================================================================

export const PerceptronActivationDiagram: React.FC = () => {
  const [fn, setFn] = useState<'relu' | 'sigmoid'>('relu');

  return (
    <div className="glass-card diagram-card">
      <div className="diagram-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Cpu size={19} color="#8b5cf6" />
          <div>
            <p className="diagram-title">Textbook Vector Architecture & Math</p>
            <p className="diagram-sub">Animated Perceptron Signal Flow & Activation Derivatives</p>
          </div>
        </div>
        <div className="segmented">
          <button
            type="button"
            className={fn === 'relu' ? 'active-teal' : ''}
            onClick={() => setFn('relu')}
          >
            ReLU · max(0, z)
          </button>
          <button
            type="button"
            className={fn === 'sigmoid' ? 'active-bad' : ''}
            onClick={() => setFn('sigmoid')}
          >
            Sigmoid · σ(z)
          </button>
        </div>
      </div>

      {/* Animated SVG Canvas: Left = Perceptron Signal Flow, Right = True ReLU / Sigmoid Curve */}
      <div
        style={{
          borderRadius: 14,
          background: 'rgba(4,7,15,0.88)',
          border: '1px solid var(--border)',
          padding: 10,
        }}
      >
        <svg viewBox="0 0 540 210" style={{ width: '100%', height: 'auto', display: 'block' }}>
          <defs>
            <linearGradient id="synapseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#06e5c3" />
            </linearGradient>
            <linearGradient id="curveGlow" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={fn === 'relu' ? '#06e5c3' : '#f59e0b'} />
              <stop offset="100%" stopColor={fn === 'relu' ? '#8b5cf6' : '#f43f5e'} />
            </linearGradient>
          </defs>

          {/* LEFT HALF: Perceptron Diagram */}
          <text x="16" y="18" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono, monospace">
            FORWARD PASS
          </text>

          {/* Animated Synapse Lines */}
          {[
            { y1: 52, w: 'w₁=0.8' },
            { y1: 106, w: 'w₂=-0.4' },
            { y1: 160, w: 'w₃=1.2' },
          ].map((edge, idx) => (
            <g key={idx}>
              <line
                x1="56"
                y1={edge.y1}
                x2="132"
                y2="106"
                stroke="rgba(148,163,184,0.22)"
                strokeWidth="2"
              />
              <line
                x1="56"
                y1={edge.y1}
                x2="132"
                y2="106"
                stroke="url(#synapseGrad)"
                strokeWidth="2.4"
                strokeDasharray="10 22"
                style={{ animation: `signalFlow ${2.1 + idx * 0.25}s linear infinite` }}
              />
              <text
                x="78"
                y={(edge.y1 + 106) / 2 - 5}
                fill="#94a3b8"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {edge.w}
              </text>
            </g>
          ))}

          {/* Input Nodes */}
          {[
            { y: 52, lbl: 'x₁' },
            { y: 106, lbl: 'x₂' },
            { y: 160, lbl: 'x₃' },
          ].map((n) => (
            <g key={n.lbl}>
              <circle cx="40" cy={n.y} r="16" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.8" />
              <text x="40" y={n.y + 4} textAnchor="middle" fill="#e2e8f0" fontSize="12" fontFamily="Georgia, serif" fontStyle="italic">
                {n.lbl}
              </text>
            </g>
          ))}

          {/* Summation Node */}
          <circle cx="152" cy="106" r="22" fill="#131c35" stroke="#8b5cf6" strokeWidth="2.2" />
          <text x="152" y="104" textAnchor="middle" fill="#c4b5fd" fontSize="16" fontFamily="Georgia, serif">
            Σ
          </text>
          <text x="152" y="118" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
            + b
          </text>

          {/* Arrow to Activation */}
          <line
            x1="174"
            y1="106"
            x2="216"
            y2="106"
            stroke="#06e5c3"
            strokeWidth="2.4"
            strokeDasharray="8 14"
            style={{ animation: 'signalFlow 1.6s linear infinite' }}
          />

          {/* Activation Box */}
          <rect
            x="218"
            y="84"
            width="52"
            height="44"
            rx="10"
            fill="#0d1829"
            stroke={fn === 'relu' ? '#06e5c3' : '#f59e0b'}
            strokeWidth="2"
          />
          <text
            x="244"
            y="110"
            textAnchor="middle"
            fill={fn === 'relu' ? '#06e5c3' : '#fbbf24'}
            fontSize="13"
            fontFamily="Georgia, serif"
            fontStyle="italic"
          >
            {fn === 'relu' ? 'ReLU' : 'σ(z)'}
          </text>

          {/* Vertical Divider */}
          <line x1="292" y1="16" x2="292" y2="196" stroke="rgba(148,163,184,0.16)" strokeDasharray="4 4" />

          {/* RIGHT HALF: True Activation Curve Plot */}
          <text x="312" y="18" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono, monospace">
            {fn === 'relu' ? 'NON-SATURATING GRADIENT (z > 0)' : 'VANISHING GRADIENT SATURATION'}
          </text>

          {/* Axes */}
          <line x1="314" y1="158" x2="520" y2="158" stroke="#334155" strokeWidth="1.4" />
          <line x1="417" y1="34" x2="417" y2="184" stroke="#334155" strokeWidth="1.4" />
          <text x="510" y="172" fill="#64748b" fontSize="10" fontFamily="Georgia, serif" fontStyle="italic">
            z
          </text>
          <text x="424" y="42" fill="#64748b" fontSize="10" fontFamily="Georgia, serif" fontStyle="italic">
            f(z)
          </text>

          {fn === 'relu' ? (
            <>
              {/* Exact ReLU Curve: flat 0 for z<=0, exact diagonal ramp for z>0 */}
              <path
                d="M 322 158 L 417 158 L 510 44"
                fill="none"
                stroke="url(#curveGlow)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Slope highlight */}
              <circle cx="468" cy="95" r="5" fill="#06e5c3" />
              <text x="434" y="76" fill="#06e5c3" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
                f′(z) = 1.0
              </text>
              <text x="322" y="148" fill="#f43f5e" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                dead zone (0)
              </text>
            </>
          ) : (
            <>
              {/* Exact Sigmoid S-Curve */}
              <path
                d="M 322 156 C 362 156, 386 144, 417 104 C 448 64, 472 52, 510 52"
                fill="none"
                stroke="url(#curveGlow)"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {/* Saturation highlight */}
              <circle cx="496" cy="52" r="5" fill="#f43f5e" />
              <text x="438" y="43" fill="#fda4af" fontSize="10" fontFamily="JetBrains Mono, monospace">
                σ′(z) → 0 (vanishes!)
              </text>
              <text x="424" y="108" fill="#fbbf24" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                max σ′ = 0.25
              </text>
            </>
          )}
        </svg>
      </div>

      {/* Crisp Textbook Mathematical Equation */}
      <div className="math-strip">
        <div>
          {fn === 'relu' ? (
            <>
              <i>y</i> = max(0, <b>w</b>
              <sup>T</sup>
              <b>x</b> + <i>b</i>) &nbsp;·&nbsp;{' '}
              <span className="math-frac">
                <span className="num">∂L</span>
                <span className="den">∂z</span>
              </span>{' '}
              = 1 for <i>z</i> &gt; 0
            </>
          ) : (
            <>
              <i>σ(z)</i> ={' '}
              <span className="math-frac">
                <span className="num">1</span>
                <span className="den">1 + e⁻ᶻ</span>
              </span>{' '}
              &nbsp;·&nbsp; <i>σ′(z)</i> = <i>σ(z)</i>(1 − <i>σ(z)</i>) ≤ 0.25
            </>
          )}
        </div>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontFamily: 'var(--font-mono)',
            fontSize: 11,
            color: fn === 'relu' ? '#06e5c3' : '#fda4af',
          }}
        >
          <Sparkles size={13} />
          {fn === 'relu' ? 'Default in hidden layers' : 'Output probabilities only'}
        </span>
      </div>
    </div>
  );
};
