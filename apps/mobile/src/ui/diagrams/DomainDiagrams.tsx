import React from 'react';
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
import type { ConceptDiagramTemplate } from '@vivavo/shared';

const VB = '0 0 360 190';

function AuroraBackdrop({ c1 = '#06E5C3', c2 = '#8B5CF6' }: { c1?: string; c2?: string }) {
  return (
    <Defs>
      <SvgLinearGradient id="auraBg" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={c1} stopOpacity="0.16" />
        <Stop offset="0.5" stopColor="#080E1B" stopOpacity="0.96" />
        <Stop offset="1" stopColor={c2} stopOpacity="0.16" />
      </SvgLinearGradient>
      <SvgLinearGradient id="cyanGrad" x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor="#06E5C3" />
        <Stop offset="1" stopColor="#38BDF8" />
      </SvgLinearGradient>
      <SvgLinearGradient id="violetGrad" x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor="#8B5CF6" />
        <Stop offset="1" stopColor="#EC4899" />
      </SvgLinearGradient>
      <Marker id="aCyan" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#06E5C3" />
      </Marker>
      <Marker id="aSky" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#38BDF8" />
      </Marker>
      <Marker id="aViolet" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#A78BFA" />
      </Marker>
      <Marker id="aAmber" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#F59E0B" />
      </Marker>
      <Marker id="aRose" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#F43F5E" />
      </Marker>
      <Marker id="aGreen" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <Path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#10B981" />
      </Marker>
    </Defs>
  );
}

function CanvasAura() {
  return (
    <Rect x="2" y="2" width="356" height="186" rx="10" fill="url(#auraBg)" stroke="#1E293B" strokeWidth="1" />
  );
}

// ============================================================================
// PYTHON INTERNALS (5 SURREAL VECTOR DIAGRAMS)
// ============================================================================

function GilThreadsVsProcessesSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#F43F5E" c2="#06E5C3" />
      <CanvasAura />
      {/* Top Lane: Threads fighting for 1 GIL lock */}
      <SvgText x="12" y="18" fill="#FDA4AF" fontSize="9.5" fontWeight="700">CPU THREADS (1 GIL LOCK: SERIALIZED)</SvgText>
      <Rect x="12" y="25" width="336" height="62" rx="10" fill="#130E1A" stroke="#F43F5E" strokeOpacity="0.45" />
      <SvgText x="22" y="47" fill="#94A3B8" fontSize="9">T1</SvgText>
      <SvgText x="22" y="72" fill="#94A3B8" fontSize="9">T2</SvgText>
      <Rect x="44" y="34" width="66" height="18" rx="5" fill="#F43F5E" fillOpacity="0.82" />
      <SvgText x="77" y="46" textAnchor="middle" fill="#FFF" fontSize="8.5" fontWeight="700">RUN (GIL)</SvgText>
      <Rect x="114" y="34" width="66" height="18" rx="5" fill="#1E293B" stroke="#475569" strokeDasharray="3,2" />
      <SvgText x="147" y="46" textAnchor="middle" fill="#64748B" fontSize="8">WAIT</SvgText>
      <Rect x="184" y="34" width="66" height="18" rx="5" fill="#F43F5E" fillOpacity="0.82" />
      <SvgText x="217" y="46" textAnchor="middle" fill="#FFF" fontSize="8.5" fontWeight="700">RUN (GIL)</SvgText>
      <Rect x="254" y="34" width="84" height="18" rx="5" fill="#0EA5E9" fillOpacity="0.28" stroke="#38BDF8" />
      <SvgText x="296" y="46" textAnchor="middle" fill="#7DD3FC" fontSize="8" fontWeight="700">I/O RELEASES GIL</SvgText>

      <Rect x="44" y="59" width="66" height="18" rx="5" fill="#1E293B" stroke="#475569" strokeDasharray="3,2" />
      <SvgText x="77" y="71" textAnchor="middle" fill="#64748B" fontSize="8">WAIT</SvgText>
      <Rect x="114" y="59" width="66" height="18" rx="5" fill="#F59E0B" fillOpacity="0.85" />
      <SvgText x="147" y="71" textAnchor="middle" fill="#0B1120" fontSize="8.5" fontWeight="700">RUN (GIL)</SvgText>
      <Rect x="184" y="59" width="66" height="18" rx="5" fill="#1E293B" stroke="#475569" strokeDasharray="3,2" />
      <SvgText x="217" y="71" textAnchor="middle" fill="#64748B" fontSize="8">WAIT</SvgText>
      <Rect x="254" y="59" width="84" height="18" rx="5" fill="#F59E0B" fillOpacity="0.85" />
      <SvgText x="296" y="71" textAnchor="middle" fill="#0B1120" fontSize="8.5" fontWeight="700">RUNS FREE</SvgText>

      {/* Bottom Lane: Multiprocessing true parallel cores */}
      <SvgText x="12" y="108" fill="#5EEAD4" fontSize="9.5" fontWeight="700">MULTIPROCESSING (SEPARATE INTERPRETERS: TRUE PARALLEL)</SvgText>
      <Rect x="12" y="115" width="336" height="62" rx="10" fill="#0B1A1E" stroke="#06E5C3" strokeOpacity="0.5" />
      <SvgText x="22" y="137" fill="#5EEAD4" fontSize="9" fontWeight="700">P1</SvgText>
      <SvgText x="22" y="162" fill="#A78BFA" fontSize="9" fontWeight="700">P2</SvgText>
      <Rect x="44" y="124" width="294" height="18" rx="5" fill="url(#cyanGrad)" fillOpacity="0.88" />
      <SvgText x="191" y="136" textAnchor="middle" fill="#050C16" fontSize="9" fontWeight="800">CORE 1: FULL CPU SPEED (OWN GIL)</SvgText>
      <Rect x="44" y="149" width="294" height="18" rx="5" fill="url(#violetGrad)" fillOpacity="0.88" />
      <SvgText x="191" y="161" textAnchor="middle" fill="#FFF" fontSize="9" fontWeight="800">CORE 2: FULL CPU SPEED (OWN GIL)</SvgText>
    </Svg>
  );
}

function MemoryRefcountGcSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#38BDF8" c2="#F59E0B" />
      <CanvasAura />
      {/* Left: Reference Counting */}
      <SvgText x="14" y="18" fill="#7DD3FC" fontSize="9.5" fontWeight="700">1. REFERENCE COUNTING (INSTANT)</SvgText>
      <Rect x="14" y="28" width="46" height="24" rx="6" fill="#0F172A" stroke="#38BDF8" />
      <SvgText x="37" y="44" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontWeight="700">a</SvgText>
      <Rect x="14" y="66" width="46" height="24" rx="6" fill="#0F172A" stroke="#38BDF8" />
      <SvgText x="37" y="82" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontWeight="700">b</SvgText>

      <Line x1="60" y1="40" x2="96" y2="54" stroke="#38BDF8" strokeWidth="1.8" markerEnd="url(#aSky)" />
      <Line x1="60" y1="78" x2="96" y2="64" stroke="#38BDF8" strokeWidth="1.8" markerEnd="url(#aSky)" />

      <Rect x="100" y="34" width="76" height="52" rx="10" fill="#101E36" stroke="#06E5C3" strokeWidth="1.8" />
      <SvgText x="138" y="54" textAnchor="middle" fill="#F8FAFC" fontSize="10" fontWeight="700">[1, 2, 3]</SvgText>
      <Rect x="114" y="62" width="48" height="16" rx="8" fill="#06E5C3" fillOpacity="0.2" stroke="#06E5C3" />
      <SvgText x="138" y="73" textAnchor="middle" fill="#5EEAD4" fontSize="8.5" fontWeight="700">ref = 2</SvgText>

      <Rect x="14" y="106" width="162" height="66" rx="10" fill="#0E1525" stroke="#1E293B" />
      <SvgText x="95" y="125" textAnchor="middle" fill="#94A3B8" fontSize="9">del a; del b  -&gt;  ref = 0</SvgText>
      <Rect x="42" y="135" width="106" height="24" rx="8" fill="#10B981" fillOpacity="0.18" stroke="#10B981" />
      <SvgText x="95" y="151" textAnchor="middle" fill="#6EE7B7" fontSize="9.5" fontWeight="700">FREED IMMEDIATELY</SvgText>

      {/* Divider */}
      <Line x1="188" y1="16" x2="188" y2="176" stroke="#334155" strokeDasharray="4,4" />

      {/* Right: Cyclic GC */}
      <SvgText x="200" y="18" fill="#FCD34D" fontSize="9.5" fontWeight="700">2. CYCLIC GARBAGE COLLECTOR</SvgText>
      <Rect x="202" y="42" width="54" height="44" rx="10" fill="#1E1528" stroke="#F59E0B" strokeWidth="1.6" />
      <SvgText x="229" y="60" textAnchor="middle" fill="#FDE68A" fontSize="10" fontWeight="700">Node A</SvgText>
      <SvgText x="229" y="74" textAnchor="middle" fill="#FCA5A5" fontSize="8.5">ref = 1</SvgText>

      <Rect x="292" y="42" width="54" height="44" rx="10" fill="#1E1528" stroke="#F59E0B" strokeWidth="1.6" />
      <SvgText x="319" y="60" textAnchor="middle" fill="#FDE68A" fontSize="10" fontWeight="700">Node B</SvgText>
      <SvgText x="319" y="74" textAnchor="middle" fill="#FCA5A5" fontSize="8.5">ref = 1</SvgText>

      <Path d="M 256 54 Q 274 36 290 54" fill="none" stroke="#F59E0B" strokeWidth="1.8" markerEnd="url(#aAmber)" />
      <Path d="M 292 74 Q 274 92 258 74" fill="none" stroke="#F59E0B" strokeWidth="1.8" markerEnd="url(#aAmber)" />

      <Rect x="200" y="106" width="148" height="66" rx="10" fill="#1B1324" stroke="#8B5CF6" strokeOpacity="0.55" />
      <SvgText x="274" y="125" textAnchor="middle" fill="#E9D5FF" fontSize="9" fontWeight="700">Unreachable Cycle!</SvgText>
      <SvgText x="274" y="141" textAnchor="middle" fill="#94A3B8" fontSize="8.5">Refcount stays 1 forever.</SvgText>
      <SvgText x="274" y="157" textAnchor="middle" fill="#C4B5FD" fontSize="8.5" fontWeight="700">Gen 0/1/2 GC sweeps cycle</SvgText>
    </Svg>
  );
}

function MutableBindingHeapSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#F43F5E" c2="#10B981" />
      <CanvasAura />
      {/* Left: Shared Alias / Shallow Copy */}
      <SvgText x="14" y="18" fill="#FDA4AF" fontSize="9.5" fontWeight="700">ALIAS / SHALLOW COPY (SHARED)</SvgText>
      <Rect x="14" y="34" width="44" height="24" rx="6" fill="#0F172A" stroke="#F43F5E" />
      <SvgText x="36" y="50" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="700">a</SvgText>
      <Rect x="14" y="76" width="44" height="24" rx="6" fill="#0F172A" stroke="#F43F5E" />
      <SvgText x="36" y="92" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="700">b</SvgText>
      <Line x1="58" y1="46" x2="94" y2="62" stroke="#F43F5E" strokeWidth="2" markerEnd="url(#aRose)" />
      <Line x1="58" y1="88" x2="94" y2="72" stroke="#F43F5E" strokeWidth="2" markerEnd="url(#aRose)" />
      <Rect x="98" y="42" width="72" height="50" rx="10" fill="#2A0F1A" stroke="#F43F5E" strokeWidth="1.8" />
      <SvgText x="134" y="63" textAnchor="middle" fill="#FECDD3" fontSize="10.5" fontWeight="700">[99, 2]</SvgText>
      <SvgText x="134" y="79" textAnchor="middle" fill="#FDA4AF" fontSize="8">1 Heap Box</SvgText>
      <Rect x="14" y="114" width="156" height="58" rx="9" fill="#1F0D14" stroke="#F43F5E" strokeOpacity="0.45" />
      <SvgText x="92" y="135" textAnchor="middle" fill="#FECDD3" fontSize="9" fontWeight="700">b[0] = 99 mutates a too!</SvgText>
      <SvgText x="92" y="153" textAnchor="middle" fill="#FDA4AF" fontSize="9">a == [99, 2]  (TRAP)</SvgText>

      <Line x1="182" y1="16" x2="182" y2="176" stroke="#334155" strokeDasharray="4,4" />

      {/* Right: Deep Copy */}
      <SvgText x="194" y="18" fill="#6EE7B7" fontSize="9.5" fontWeight="700">COPY.DEEPCOPY (ISOLATED)</SvgText>
      <Rect x="194" y="34" width="44" height="24" rx="6" fill="#0F172A" stroke="#06E5C3" />
      <SvgText x="216" y="50" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="700">a</SvgText>
      <Rect x="194" y="76" width="44" height="24" rx="6" fill="#0F172A" stroke="#8B5CF6" />
      <SvgText x="216" y="92" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="700">b</SvgText>
      <Line x1="238" y1="46" x2="270" y2="46" stroke="#06E5C3" strokeWidth="2" markerEnd="url(#aCyan)" />
      <Line x1="238" y1="88" x2="270" y2="88" stroke="#A78BFA" strokeWidth="2" markerEnd="url(#aViolet)" />
      <Rect x="274" y="32" width="74" height="28" rx="8" fill="#0A2322" stroke="#06E5C3" strokeWidth="1.6" />
      <SvgText x="311" y="50" textAnchor="middle" fill="#5EEAD4" fontSize="10" fontWeight="700">[1, 2]</SvgText>
      <Rect x="274" y="74" width="74" height="28" rx="8" fill="#1C1333" stroke="#8B5CF6" strokeWidth="1.6" />
      <SvgText x="311" y="92" textAnchor="middle" fill="#DDD6FE" fontSize="10" fontWeight="700">[99, 2]</SvgText>
      <Rect x="194" y="114" width="154" height="58" rx="9" fill="#0A1F1C" stroke="#10B981" strokeOpacity="0.45" />
      <SvgText x="271" y="135" textAnchor="middle" fill="#A7F3D0" fontSize="9" fontWeight="700">2 separate heap objects</SvgText>
      <SvgText x="271" y="153" textAnchor="middle" fill="#6EE7B7" fontSize="9">a stays [1, 2] (SAFE)</SvgText>
    </Svg>
  );
}

function HashTableDictSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#06E5C3" c2="#38BDF8" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#5EEAD4" fontSize="9.5" fontWeight="700">DICT / SET HASH TABLE: O(1) DIRECT SLOT JUMP</SvgText>
      {/* Key box */}
      <Rect x="14" y="42" width="74" height="36" rx="9" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
      <SvgText x="51" y="57" textAnchor="middle" fill="#7DD3FC" fontSize="9" fontWeight="700">Key</SvgText>
      <SvgText x="51" y="71" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="700">"user_42"</SvgText>

      <Line x1="88" y1="60" x2="114" y2="60" stroke="#38BDF8" strokeWidth="1.8" markerEnd="url(#aSky)" />

      {/* Hash fn */}
      <Rect x="118" y="38" width="84" height="44" rx="10" fill="#17122B" stroke="#8B5CF6" strokeWidth="1.8" />
      <SvgText x="160" y="56" textAnchor="middle" fill="#DDD6FE" fontSize="9.5" fontWeight="700">hash(key)</SvgText>
      <SvgText x="160" y="71" textAnchor="middle" fill="#A78BFA" fontSize="8.5">% 8 = slot 2</SvgText>

      <Line x1="202" y1="60" x2="232" y2="75" stroke="#06E5C3" strokeWidth="2" markerEnd="url(#aCyan)" />

      {/* Bucket Array */}
      {[
        { idx: 0, val: 'empty', hit: false },
        { idx: 1, val: '"id_9": 7', hit: false },
        { idx: 2, val: '"user_42": 98', hit: true },
        { idx: 3, val: 'empty', hit: false },
      ].map((slot, i) => (
        <G key={slot.idx}>
          <Rect
            x="236"
            y={28 + i * 26}
            width="110"
            height="22"
            rx="6"
            fill={slot.hit ? '#0A2C2A' : '#0F172A'}
            stroke={slot.hit ? '#06E5C3' : '#1E293B'}
            strokeWidth={slot.hit ? 1.8 : 1}
          />
          <SvgText x="246" y={42 + i * 26} fill={slot.hit ? '#5EEAD4' : '#64748B'} fontSize="8.5" fontWeight="700">
            {`[${slot.idx}]`}
          </SvgText>
          <SvgText x="266" y={42 + i * 26} fill={slot.hit ? '#FFF' : '#64748B'} fontSize="8.5" fontWeight={slot.hit ? '700' : '400'}>
            {slot.val}
          </SvgText>
        </G>
      ))}

      {/* Bottom Comparison Strip */}
      <Rect x="14" y="138" width="160" height="38" rx="9" fill="#0A2322" stroke="#06E5C3" strokeOpacity="0.5" />
      <SvgText x="94" y="154" textAnchor="middle" fill="#5EEAD4" fontSize="9.5" fontWeight="700">dict / set lookup: O(1)</SvgText>
      <SvgText x="94" y="168" textAnchor="middle" fill="#94A3B8" fontSize="8">1 jump even with 1M keys</SvgText>

      <Rect x="186" y="138" width="160" height="38" rx="9" fill="#231218" stroke="#F43F5E" strokeOpacity="0.45" />
      <SvgText x="266" y="154" textAnchor="middle" fill="#FDA4AF" fontSize="9.5" fontWeight="700">list `in` scan: O(n)</SvgText>
      <SvgText x="266" y="168" textAnchor="middle" fill="#94A3B8" fontSize="8">Checks every item 1 by 1</SvgText>
    </Svg>
  );
}

function AsyncioEventLoopSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#06E5C3" c2="#8B5CF6" />
      <CanvasAura />
      {/* Event Loop Ring */}
      <SvgText x="14" y="18" fill="#5EEAD4" fontSize="9.5" fontWeight="700">ASYNCIO SINGLE-THREADED EVENT LOOP</SvgText>
      <Circle cx="84" cy="100" r="46" fill="#0C172B" stroke="#06E5C3" strokeWidth="2.5" strokeDasharray="10,4" />
      <Circle cx="84" cy="100" r="30" fill="#111C33" stroke="#38BDF8" strokeWidth="1.5" />
      <SvgText x="84" y="96" textAnchor="middle" fill="#F8FAFC" fontSize="10" fontWeight="800">EVENT</SvgText>
      <SvgText x="84" y="110" textAnchor="middle" fill="#5EEAD4" fontSize="10" fontWeight="800">LOOP</SvgText>

      {/* Non-blocking tasks */}
      <Line x1="130" y1="74" x2="178" y2="54" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#aCyan)" />
      <Rect x="182" y="34" width="164" height="36" rx="9" fill="#0B2226" stroke="#06E5C3" />
      <SvgText x="264" y="50" textAnchor="middle" fill="#5EEAD4" fontSize="9" fontWeight="700">Task A: await httpx.get()</SvgText>
      <SvgText x="264" y="63" textAnchor="middle" fill="#94A3B8" fontSize="8">Yields control while waiting on I/O</SvgText>

      <Line x1="132" y1="100" x2="178" y2="100" stroke="#8B5CF6" strokeWidth="1.8" markerEnd="url(#aViolet)" />
      <Rect x="182" y="82" width="164" height="36" rx="9" fill="#19132E" stroke="#8B5CF6" />
      <SvgText x="264" y="98" textAnchor="middle" fill="#DDD6FE" fontSize="9" fontWeight="700">Task B: /fast responds (2ms)</SvgText>
      <SvgText x="264" y="111" textAnchor="middle" fill="#94A3B8" fontSize="8">Runs immediately during Task A wait</SvgText>

      <Line x1="130" y1="126" x2="178" y2="146" stroke="#F43F5E" strokeWidth="1.8" markerEnd="url(#aRose)" />
      <Rect x="182" y="130" width="164" height="38" rx="9" fill="#2A0F1A" stroke="#F43F5E" />
      <SvgText x="264" y="146" textAnchor="middle" fill="#FDA4AF" fontSize="9" fontWeight="700">TRAP: requests.get() / time.sleep()</SvgText>
      <SvgText x="264" y="160" textAnchor="middle" fill="#FECDD3" fontSize="8">Freezes loop! Use asyncio.to_thread()</SvgText>
    </Svg>
  );
}

// ============================================================================
// DATA SCIENCE (4 SURREAL VECTOR DIAGRAMS)
// ============================================================================

function AbTestingSrmSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#10B981" c2="#F43F5E" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#6EE7B7" fontSize="9.5" fontWeight="700">A/B RANDOMIZATION & SAMPLE RATIO MISMATCH (SRM)</SvgText>
      {/* Traffic node */}
      <Rect x="14" y="64" width="76" height="44" rx="10" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
      <SvgText x="52" y="83" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" fontWeight="700">100k Users</SvgText>
      <SvgText x="52" y="98" textAnchor="middle" fill="#94A3B8" fontSize="8">50/50 Split</SvgText>

      <Line x1="90" y1="76" x2="128" y2="54" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#aCyan)" />
      <Line x1="90" y1="96" x2="128" y2="118" stroke="#8B5CF6" strokeWidth="1.8" markerEnd="url(#aViolet)" />

      {/* Control */}
      <Rect x="132" y="32" width="104" height="44" rx="9" fill="#0B2226" stroke="#06E5C3" />
      <SvgText x="184" y="50" textAnchor="middle" fill="#5EEAD4" fontSize="9.5" fontWeight="700">Control (A)</SvgText>
      <SvgText x="184" y="65" textAnchor="middle" fill="#CBD5E1" fontSize="8.5">50,020 users (50.0%)</SvgText>

      {/* Variant */}
      <Rect x="132" y="96" width="104" height="44" rx="9" fill="#2A0F1A" stroke="#F43F5E" />
      <SvgText x="184" y="114" textAnchor="middle" fill="#FDA4AF" fontSize="9.5" fontWeight="700">Variant (B)</SvgText>
      <SvgText x="184" y="129" textAnchor="middle" fill="#FECDD3" fontSize="8.5">46,100 users (46.1%!)</SvgText>

      {/* SRM Alarm */}
      <Line x1="236" y1="118" x2="256" y2="104" stroke="#F43F5E" strokeWidth="1.8" markerEnd="url(#aRose)" />
      <Rect x="258" y="36" width="88" height="104" rx="10" fill="#1F0D14" stroke="#F43F5E" strokeWidth="1.6" />
      <SvgText x="302" y="58" textAnchor="middle" fill="#FDA4AF" fontSize="9.5" fontWeight="800">SRM ALERT</SvgText>
      <SvgText x="302" y="75" textAnchor="middle" fill="#FDE68A" fontSize="8.5">Chi2 p &lt; 0.001</SvgText>
      <SvgText x="302" y="95" textAnchor="middle" fill="#E2E8F0" fontSize="8">Variant dropped</SvgText>
      <SvgText x="302" y="108" textAnchor="middle" fill="#E2E8F0" fontSize="8">3,900 users.</SvgText>
      <SvgText x="302" y="128" textAnchor="middle" fill="#FCA5A5" fontSize="8" fontWeight="700">DO NOT SHIP!</SvgText>

      <SvgText x="180" y="172" textAnchor="middle" fill="#94A3B8" fontSize="8.5">Always verify 50/50 split integrity before trusting any lift or p-value.</SvgText>
    </Svg>
  );
}

function CausalDidSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#38BDF8" c2="#10B981" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#7DD3FC" fontSize="9.5" fontWeight="700">DIFFERENCE-IN-DIFFERENCES (CAUSAL LIFT)</SvgText>
      {/* Axes */}
      <Line x1="40" y1="154" x2="338" y2="154" stroke="#475569" strokeWidth="1.4" />
      <Line x1="40" y1="30" x2="40" y2="154" stroke="#475569" strokeWidth="1.4" />
      {/* Launch vertical line */}
      <Line x1="175" y1="32" x2="175" y2="154" stroke="#F59E0B" strokeDasharray="4,3" strokeWidth="1.4" />
      <SvgText x="175" y="168" textAnchor="middle" fill="#FCD34D" fontSize="8.5" fontWeight="700">Policy Launch</SvgText>
      <SvgText x="95" y="168" textAnchor="middle" fill="#64748B" fontSize="8.5">Pre-Period</SvgText>
      <SvgText x="265" y="168" textAnchor="middle" fill="#64748B" fontSize="8.5">Post-Period</SvgText>

      {/* Control group line */}
      <Path d="M 55 130 L 175 112 L 315 96" fill="none" stroke="#94A3B8" strokeWidth="2.4" />
      <Circle cx="315" cy="96" r="3.5" fill="#94A3B8" />
      <SvgText x="320" y="100" fill="#94A3B8" fontSize="8.5">Control</SvgText>

      {/* Treated counterfactual dashed */}
      <Path d="M 175 84 L 315 68" fill="none" stroke="#06E5C3" strokeWidth="1.8" strokeDasharray="5,4" />
      <SvgText x="242" y="88" fill="#5EEAD4" fontSize="8">Counterfactual</SvgText>

      {/* Treated actual line */}
      <Path d="M 55 102 L 175 84 L 315 40" fill="none" stroke="#06E5C3" strokeWidth="2.8" />
      <Circle cx="315" cy="40" r="4" fill="#06E5C3" />
      <SvgText x="278" y="36" fill="#5EEAD4" fontSize="8.5" fontWeight="700">Treated</SvgText>

      {/* Causal Lift Delta */}
      <Line x1="315" y1="44" x2="315" y2="66" stroke="#10B981" strokeWidth="2.4" />
      <Rect x="220" y="42" width="84" height="20" rx="6" fill="#064E3B" stroke="#10B981" />
      <SvgText x="262" y="55" textAnchor="middle" fill="#6EE7B7" fontSize="8.5" fontWeight="700">Causal Lift Δ</SvgText>

      <SvgText x="108" y="78" fill="#CBD5E1" fontSize="8">Parallel Trends</SvgText>
    </Svg>
  );
}

function TimeSeriesDecompSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#38BDF8" c2="#8B5CF6" />
      <CanvasAura />
      <SvgText x="14" y="16" fill="#7DD3FC" fontSize="9.5" fontWeight="700">TIME SERIES DECOMPOSITION: Y(t) = TREND + SEASONAL + NOISE</SvgText>
      {/* Band 1: Trend */}
      <Rect x="14" y="24" width="332" height="44" rx="8" fill="#0D1628" stroke="#1E293B" />
      <SvgText x="24" y="40" fill="#06E5C3" fontSize="8.5" fontWeight="700">TREND</SvgText>
      <SvgText x="24" y="54" fill="#64748B" fontSize="7.5">Long-term drift</SvgText>
      <Path d="M 96 58 Q 200 50 332 32" fill="none" stroke="#06E5C3" strokeWidth="2.4" />

      {/* Band 2: Seasonality */}
      <Rect x="14" y="74" width="332" height="44" rx="8" fill="#0D1628" stroke="#1E293B" />
      <SvgText x="24" y="90" fill="#A78BFA" fontSize="8.5" fontWeight="700">SEASONAL</SvgText>
      <SvgText x="24" y="104" fill="#64748B" fontSize="7.5">Repeating cycle</SvgText>
      <Path
        d="M 96 96 Q 112 78 128 96 T 160 96 T 192 96 T 224 96 T 256 96 T 288 96 T 320 96"
        fill="none"
        stroke="#A78BFA"
        strokeWidth="2.2"
      />

      {/* Band 3: Residual */}
      <Rect x="14" y="124" width="332" height="48" rx="8" fill="#0D1628" stroke="#1E293B" />
      <SvgText x="24" y="142" fill="#F59E0B" fontSize="8.5" fontWeight="700">RESIDUAL</SvgText>
      <SvgText x="24" y="156" fill="#64748B" fontSize="7.5">White noise / spike</SvgText>
      <Path
        d="M 96 148 L 116 144 L 136 153 L 156 146 L 176 150 L 196 130 L 216 152 L 236 145 L 256 151 L 276 147 L 296 150 L 326 146"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="1.8"
      />
      <Circle cx="196" cy="130" r="4" fill="#F43F5E" />
      <SvgText x="210" y="135" fill="#FDA4AF" fontSize="8" fontWeight="700">Outlier!</SvgText>
    </Svg>
  );
}

function SqlWindowFrameSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#06E5C3" c2="#38BDF8" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#5EEAD4" fontSize="9.5" fontWeight="700">SQL WINDOW: SUM(rev) OVER (PARTITION BY dept ORDER BY day)</SvgText>
      {/* Header row */}
      <Rect x="14" y="26" width="332" height="22" rx="6" fill="#111C33" />
      <SvgText x="44" y="40" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontWeight="700">DEPT</SvgText>
      <SvgText x="108" y="40" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontWeight="700">DAY</SvgText>
      <SvgText x="172" y="40" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontWeight="700">REV</SvgText>
      <SvgText x="275" y="40" textAnchor="middle" fill="#5EEAD4" fontSize="8.5" fontWeight="700">RUNNING_SUM</SvgText>

      {[
        { d: 'AI', day: 'Mon', rev: '$10', run: '$10', part: '#06E5C3' },
        { d: 'AI', day: 'Tue', rev: '$25', run: '$35  (10+25)', part: '#06E5C3' },
        { d: 'AI', day: 'Wed', rev: '$15', run: '$50  (35+15)', part: '#06E5C3' },
        { d: 'ML', day: 'Mon', rev: '$40', run: '$40  (resets!)', part: '#A78BFA' },
      ].map((r, i) => (
        <G key={i}>
          <Rect
            x="14"
            y={52 + i * 27}
            width="332"
            height="23"
            rx="6"
            fill={i === 2 ? '#0A2C2A' : i === 3 ? '#1B1330' : '#0C1425'}
            stroke={i === 2 ? '#06E5C3' : i === 3 ? '#8B5CF6' : '#1E293B'}
          />
          <SvgText x="44" y={67 + i * 27} textAnchor="middle" fill={r.part} fontSize="9" fontWeight="700">{r.d}</SvgText>
          <SvgText x="108" y={67 + i * 27} textAnchor="middle" fill="#E2E8F0" fontSize="9">{r.day}</SvgText>
          <SvgText x="172" y={67 + i * 27} textAnchor="middle" fill="#CBD5E1" fontSize="9">{r.rev}</SvgText>
          <SvgText x="275" y={67 + i * 27} textAnchor="middle" fill={i === 3 ? '#DDD6FE' : '#5EEAD4'} fontSize="9" fontWeight="700">{r.run}</SvgText>
        </G>
      ))}
      <SvgText x="180" y="177" textAnchor="middle" fill="#94A3B8" fontSize="8.5">Unlike GROUP BY, window functions keep every row while computing running totals.</SvgText>
    </Svg>
  );
}

// ============================================================================
// MACHINE LEARNING APPLIED (4 SURREAL VECTOR DIAGRAMS)
// ============================================================================

function KmeansClustersSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#06E5C3" c2="#F59E0B" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#5EEAD4" fontSize="9.5" fontWeight="700">K-MEANS CENTROIDS VS DBSCAN DENSITY CLUSTERS</SvgText>
      {/* Left: K-Means */}
      <Rect x="14" y="26" width="160" height="148" rx="10" fill="#0B1324" stroke="#1E293B" />
      <SvgText x="94" y="42" textAnchor="middle" fill="#7DD3FC" fontSize="9" fontWeight="700">K-Means (Spherical)</SvgText>
      <Circle cx="62" cy="96" r="34" fill="#06E5C3" fillOpacity="0.1" stroke="#06E5C3" strokeDasharray="3,3" />
      <Circle cx="128" cy="124" r="30" fill="#8B5CF6" fillOpacity="0.12" stroke="#8B5CF6" strokeDasharray="3,3" />
      {[[48,86],[70,84],[54,108],[74,106],[62,92]].map(([x,y],i)=>(<Circle key={i} cx={x} cy={y} r="3.5" fill="#06E5C3" />))}
      {[[118,118],[138,114],[124,134],[140,132]].map(([x,y],i)=>(<Circle key={i} cx={x} cy={y} r="3.5" fill="#A78BFA" />))}
      {/* Centroid X */}
      <Circle cx="62" cy="96" r="6" fill="#050C16" stroke="#FDE68A" strokeWidth="2" />
      <Circle cx="128" cy="124" r="6" fill="#050C16" stroke="#FDE68A" strokeWidth="2" />
      <SvgText x="94" y="166" textAnchor="middle" fill="#94A3B8" fontSize="8">Must pick K; sensitive to outliers</SvgText>

      {/* Right: DBSCAN */}
      <Rect x="186" y="26" width="160" height="148" rx="10" fill="#0B1324" stroke="#1E293B" />
      <SvgText x="266" y="42" textAnchor="middle" fill="#6EE7B7" fontSize="9" fontWeight="700">DBSCAN (Any Shape + Noise)</SvgText>
      {/* Crescent moon cluster */}
      <Path d="M 206 116 Q 246 58 296 84" fill="none" stroke="#10B981" strokeWidth="14" strokeOpacity="0.22" strokeLinecap="round" />
      {[[208,114],[222,92],[242,76],[264,74],[286,80],[296,86]].map(([x,y],i)=>(<Circle key={i} cx={x} cy={y} r="3.5" fill="#10B981" />))}
      {/* Second arc */}
      <Path d="M 244 132 Q 284 148 322 118" fill="none" stroke="#38BDF8" strokeWidth="14" strokeOpacity="0.22" strokeLinecap="round" />
      {[[246,132],[266,138],[288,136],[308,128],[322,118]].map(([x,y],i)=>(<Circle key={i} cx={x} cy={y} r="3.5" fill="#38BDF8" />))}
      {/* Outlier noise point */}
      <Circle cx="322" cy="64" r="4.5" fill="#F43F5E" />
      <SvgText x="322" y="55" textAnchor="middle" fill="#FDA4AF" fontSize="7.5" fontWeight="700">Noise (-1)</SvgText>
      <SvgText x="266" y="166" textAnchor="middle" fill="#94A3B8" fontSize="8">Auto-finds clusters + flags outliers</SvgText>
    </Svg>
  );
}

function RocPrCurvesSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#F59E0B" c2="#F43F5E" />
      <CanvasAura />
      <SvgText x="14" y="16" fill="#FCD34D" fontSize="9.5" fontWeight="700">1% FRAUD IMBALANCE: WHY ROC-AUC LIES & PR-AUC TELLS TRUTH</SvgText>
      {/* Left: ROC */}
      <Rect x="14" y="24" width="160" height="148" rx="10" fill="#0B1324" stroke="#1E293B" />
      <SvgText x="94" y="40" textAnchor="middle" fill="#6EE7B7" fontSize="9" fontWeight="700">ROC-AUC = 0.94 (Looks Great!)</SvgText>
      <Line x1="34" y1="146" x2="158" y2="146" stroke="#475569" />
      <Line x1="34" y1="52" x2="34" y2="146" stroke="#475569" />
      <Line x1="34" y1="146" x2="158" y2="52" stroke="#334155" strokeDasharray="3,3" />
      <Path d="M 34 146 Q 42 58 158 52" fill="none" stroke="#10B981" strokeWidth="2.8" />
      <SvgText x="96" y="162" textAnchor="middle" fill="#94A3B8" fontSize="8">Massive True Negatives hide FPs</SvgText>

      {/* Right: PR */}
      <Rect x="186" y="24" width="160" height="148" rx="10" fill="#1C0E16" stroke="#F43F5E" strokeOpacity="0.55" />
      <SvgText x="266" y="40" textAnchor="middle" fill="#FDA4AF" fontSize="9" fontWeight="700">PR-AUC = 0.21 (Truth!)</SvgText>
      <Line x1="206" y1="146" x2="330" y2="146" stroke="#475569" />
      <Line x1="206" y1="52" x2="206" y2="146" stroke="#475569" />
      <Path d="M 206 60 Q 222 134 330 142" fill="none" stroke="#F43F5E" strokeWidth="2.8" />
      <SvgText x="268" y="162" textAnchor="middle" fill="#FECDD3" fontSize="8">Precision collapses on rare class</SvgText>
    </Svg>
  );
}

function ShapWaterfallSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#10B981" c2="#F43F5E" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#5EEAD4" fontSize="9.5" fontWeight="700">SHAP WATERFALL: HOW EACH FEATURE PUSHES PREDICTION</SvgText>
      <Line x1="176" y1="28" x2="176" y2="156" stroke="#475569" strokeDasharray="3,3" />
      <SvgText x="176" y="170" textAnchor="middle" fill="#94A3B8" fontSize="8.5">Base Value E[f(x)] = 0.30</SvgText>

      {/* Feature 1: +0.32 */}
      <SvgText x="16" y="48" fill="#E2E8F0" fontSize="9">Late Payments = 3</SvgText>
      <Rect x="176" y="34" width="96" height="20" rx="5" fill="#F43F5E" fillOpacity="0.85" />
      <SvgText x="224" y="48" textAnchor="middle" fill="#FFF" fontSize="8.5" fontWeight="700">+0.32 Risk</SvgText>

      {/* Feature 2: +0.18 */}
      <SvgText x="16" y="78" fill="#E2E8F0" fontSize="9">Credit Util = 91%</SvgText>
      <Rect x="272" y="64" width="54" height="20" rx="5" fill="#F43F5E" fillOpacity="0.72" />
      <SvgText x="299" y="78" textAnchor="middle" fill="#FFF" fontSize="8.5" fontWeight="700">+0.18</SvgText>

      {/* Feature 3: -0.14 */}
      <SvgText x="16" y="108" fill="#E2E8F0" fontSize="9">Income = $140k</SvgText>
      <Rect x="284" y="94" width="42" height="20" rx="5" fill="#10B981" fillOpacity="0.85" />
      <SvgText x="305" y="108" textAnchor="middle" fill="#050C16" fontSize="8.5" fontWeight="800">-0.14</SvgText>

      {/* Final Prediction */}
      <Rect x="196" y="128" width="136" height="24" rx="8" fill="#17122B" stroke="#8B5CF6" strokeWidth="1.6" />
      <SvgText x="264" y="144" textAnchor="middle" fill="#E9D5FF" fontSize="9.5" fontWeight="800">Final f(x) = 0.66 Default</SvgText>
    </Svg>
  );
}

function CvLeakageSplitSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#F43F5E" c2="#06E5C3" />
      <CanvasAura />
      {/* Bad: Random split on time series */}
      <SvgText x="14" y="18" fill="#FDA4AF" fontSize="9.5" fontWeight="700">BAD: RANDOM K-FOLD ON TIME DATA (FUTURE LEAKS INTO PAST)</SvgText>
      <Rect x="14" y="26" width="332" height="32" rx="8" fill="#1B0E14" stroke="#F43F5E" strokeOpacity="0.5" />
      {['Train', 'Val', 'Train', 'Val', 'Train'].map((lbl, i) => (
        <G key={i}>
          <Rect x={22 + i * 64} y="32" width="58" height="20" rx="5" fill={lbl === 'Val' ? '#F43F5E' : '#334155'} />
          <SvgText x={51 + i * 64} y="45" textAnchor="middle" fill="#FFF" fontSize="8.5" fontWeight="700">{lbl}</SvgText>
        </G>
      ))}

      {/* Good: Expanding Window TimeSeriesSplit */}
      <SvgText x="14" y="80" fill="#6EE7B7" fontSize="9.5" fontWeight="700">GOOD: EXPANDING TIME-SERIES SPLIT (STRICT CHRONOLOGICAL)</SvgText>
      {[1, 2, 3].map((fold) => (
        <G key={fold}>
          <SvgText x="14" y={78 + fold * 28} fill="#94A3B8" fontSize="8.5">{`F${fold}`}</SvgText>
          <Rect x="36" y={65 + fold * 28} width={fold * 76} height="19" rx="5" fill="#06E5C3" fillOpacity="0.82" />
          <SvgText x={36 + (fold * 76) / 2} y={78 + fold * 28} textAnchor="middle" fill="#050C16" fontSize="8.5" fontWeight="800">TRAIN (Past)</SvgText>
          <Rect x={40 + fold * 76} y={65 + fold * 28} width="64" height="19" rx="5" fill="#8B5CF6" />
          <SvgText x={72 + fold * 76} y={78 + fold * 28} textAnchor="middle" fill="#FFF" fontSize="8.5" fontWeight="700">VAL (Future)</SvgText>
        </G>
      ))}
      <SvgText x="180" y="182" textAnchor="middle" fill="#94A3B8" fontSize="8">Fit scalers & target encoders ONLY inside each Train fold.</SvgText>
    </Svg>
  );
}

// ============================================================================
// AI EXTENDED (2 SURREAL VECTOR DIAGRAMS)
// ============================================================================

function RlMdpLoopSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#8B5CF6" c2="#06E5C3" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#C4B5FD" fontSize="9.5" fontWeight="700">MARKOV DECISION PROCESS (AGENT-ENVIRONMENT LOOP)</SvgText>
      {/* Agent Box */}
      <Rect x="116" y="30" width="128" height="44" rx="12" fill="#181230" stroke="#8B5CF6" strokeWidth="2" />
      <SvgText x="180" y="50" textAnchor="middle" fill="#E9D5FF" fontSize="11" fontWeight="800">AGENT (Policy π)</SvgText>
      <SvgText x="180" y="64" textAnchor="middle" fill="#94A3B8" fontSize="8">Picks action a_t to max Σ γ^t r_t</SvgText>

      {/* Environment Box */}
      <Rect x="116" y="124" width="128" height="44" rx="12" fill="#0A2326" stroke="#06E5C3" strokeWidth="2" />
      <SvgText x="180" y="144" textAnchor="middle" fill="#5EEAD4" fontSize="11" fontWeight="800">ENVIRONMENT</SvgText>
      <SvgText x="180" y="158" textAnchor="middle" fill="#94A3B8" fontSize="8">Transitions P(s' | s, a)</SvgText>

      {/* Right Arrow: Action */}
      <Path d="M 244 52 C 304 52 304 146 248 146" fill="none" stroke="#F59E0B" strokeWidth="2.2" markerEnd="url(#aAmber)" />
      <Rect x="272" y="88" width="76" height="24" rx="7" fill="#23180A" stroke="#F59E0B" />
      <SvgText x="310" y="103" textAnchor="middle" fill="#FDE68A" fontSize="9" fontWeight="700">Action a_t</SvgText>

      {/* Left Arrow: State & Reward */}
      <Path d="M 116 146 C 56 146 56 52 112 52" fill="none" stroke="#06E5C3" strokeWidth="2.2" markerEnd="url(#aCyan)" />
      <Rect x="10" y="82" width="88" height="36" rx="7" fill="#0B2226" stroke="#06E5C3" />
      <SvgText x="54" y="97" textAnchor="middle" fill="#5EEAD4" fontSize="9" fontWeight="700">State s_(t+1)</SvgText>
      <SvgText x="54" y="111" textAnchor="middle" fill="#6EE7B7" fontSize="8.5" fontWeight="700">Reward r_(t+1)</SvgText>
    </Svg>
  );
}

function EmbeddingVectorSpaceSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#38BDF8" c2="#EC4899" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#7DD3FC" fontSize="9.5" fontWeight="700">EMBEDDING VECTOR GEOMETRY: COSINE ANGLE VS L2 DISTANCE</SvgText>
      {/* Origin */}
      <Line x1="48" y1="158" x2="330" y2="158" stroke="#334155" strokeWidth="1.4" />
      <Line x1="48" y1="30" x2="48" y2="158" stroke="#334155" strokeWidth="1.4" />
      <Circle cx="48" cy="158" r="3.5" fill="#94A3B8" />

      {/* Vector 1: Short doc */}
      <Line x1="48" y1="158" x2="154" y2="74" stroke="#06E5C3" strokeWidth="2.6" markerEnd="url(#aCyan)" />
      <SvgText x="62" y="58" fill="#5EEAD4" fontSize="9" fontWeight="700">"Python GIL" (short)</SvgText>

      {/* Vector 2: Long doc same meaning (small angle!) */}
      <Line x1="48" y1="158" x2="246" y2="48" stroke="#38BDF8" strokeWidth="2.6" markerEnd="url(#aSky)" />
      <SvgText x="248" y="42" fill="#7DD3FC" fontSize="9" fontWeight="700">"CPython Lock"</SvgText>
      <SvgText x="248" y="53" fill="#94A3B8" fontSize="7.8">(long doc)</SvgText>

      {/* Small angle arc */}
      <Path d="M 96 120 A 56 56 0 0 1 104 128" fill="none" stroke="#FDE68A" strokeWidth="2" />
      <SvgText x="114" y="128" fill="#FDE68A" fontSize="8.5" fontWeight="700">θ ≈ 8° (cos ≈ 0.99)</SvgText>

      {/* Unrelated Technical Vector */}
      <Line x1="48" y1="158" x2="288" y2="144" stroke="#F43F5E" strokeWidth="2.2" markerEnd="url(#aRose)" />
      <SvgText x="292" y="140" fill="#FDA4AF" fontSize="9" fontWeight="700">"CSS Grid"</SvgText>

      <SvgText x="180" y="177" textAnchor="middle" fill="#94A3B8" fontSize="8.5">Cosine similarity compares direction (meaning) even when text lengths differ.</SvgText>
    </Svg>
  );
}

// ============================================================================
// GENERATIVE AI (4 SURREAL VECTOR DIAGRAMS)
// ============================================================================

function TokenizationBpeSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#8B5CF6" c2="#06E5C3" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#C4B5FD" fontSize="9.5" fontWeight="700">BYTE-PAIR ENCODING (BPE): SUBWORD SPLITTING</SvgText>
      {/* Input Text */}
      <Rect x="18" y="28" width="324" height="30" rx="8" fill="#0F172A" stroke="#334155" />
      <SvgText x="180" y="47" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontWeight="700">"Unbelievable tokenizers!"</SvgText>

      <Line x1="180" y1="58" x2="180" y2="76" stroke="#8B5CF6" strokeWidth="2" markerEnd="url(#aViolet)" />

      {/* Colored Subword Token Chips */}
      {[
        { txt: 'Un', id: '1844', x: 14, w: 46, c: '#06E5C3' },
        { txt: 'believ', id: '19320', x: 66, w: 68, c: '#38BDF8' },
        { txt: 'able', id: '481', x: 140, w: 54, c: '#8B5CF6' },
        { txt: ' token', id: '4037', x: 200, w: 64, c: '#F59E0B' },
        { txt: 'izers!', id: '12904', x: 270, w: 76, c: '#EC4899' },
      ].map((tk) => (
        <G key={tk.id}>
          <Rect x={tk.x} y="82" width={tk.w} height="48" rx="9" fill="#0E1729" stroke={tk.c} strokeWidth="1.8" />
          <SvgText x={tk.x + tk.w / 2} y="102" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="700">{tk.txt}</SvgText>
          <SvgText x={tk.x + tk.w / 2} y="120" textAnchor="middle" fill={tk.c} fontSize="8.5" fontWeight="700">{`#${tk.id}`}</SvgText>
        </G>
      ))}

      <Rect x="14" y="144" width="332" height="32" rx="8" fill="#13192B" stroke="#1E293B" />
      <SvgText x="180" y="164" textAnchor="middle" fill="#CBD5E1" fontSize="8.5">LLMs never see raw letters; rare words split into frequent subword IDs.</SvgText>
    </Svg>
  );
}

function KvCachePrefillSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#06E5C3" c2="#F43F5E" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#5EEAD4" fontSize="9.5" fontWeight="700">KV CACHE: PREFILL ONCE, REUSE K & V ON EVERY NEW TOKEN</SvgText>

      {/* Prefill */}
      <Rect x="14" y="28" width="142" height="72" rx="10" fill="#111C33" stroke="#38BDF8" strokeWidth="1.6" />
      <SvgText x="85" y="46" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" fontWeight="800">1. PREFILL (Parallel)</SvgText>
      <SvgText x="85" y="61" textAnchor="middle" fill="#94A3B8" fontSize="8">All prompt tokens at once</SvgText>
      <Rect x="26" y="70" width="118" height="20" rx="5" fill="#06E5C3" fillOpacity="0.22" stroke="#06E5C3" />
      <SvgText x="85" y="83" textAnchor="middle" fill="#5EEAD4" fontSize="8.5" fontWeight="700">Store K[1..n], V[1..n]</SvgText>

      <Line x1="156" y1="64" x2="188" y2="64" stroke="#06E5C3" strokeWidth="2" markerEnd="url(#aCyan)" />

      {/* Decode */}
      <Rect x="192" y="28" width="154" height="72" rx="10" fill="#0A2322" stroke="#06E5C3" strokeWidth="1.8" />
      <SvgText x="269" y="46" textAnchor="middle" fill="#5EEAD4" fontSize="9.5" fontWeight="800">2. DECODE (Memory-Bound)</SvgText>
      <SvgText x="269" y="61" textAnchor="middle" fill="#E2E8F0" fontSize="8">New token q_t attends cached KV</SvgText>
      <Rect x="206" y="70" width="126" height="20" rx="5" fill="#8B5CF6" fillOpacity="0.28" stroke="#8B5CF6" />
      <SvgText x="269" y="83" textAnchor="middle" fill="#DDD6FE" fontSize="8.5" fontWeight="700">Append only k_t, v_t</SvgText>

      {/* Bottom Memory Cost Callout */}
      <Rect x="14" y="114" width="160" height="58" rx="9" fill="#0D192B" stroke="#10B981" strokeOpacity="0.5" />
      <SvgText x="94" y="135" textAnchor="middle" fill="#6EE7B7" fontSize="9.5" fontWeight="700">Compute: O(n^2) -&gt; O(n)</SvgText>
      <SvgText x="94" y="152" textAnchor="middle" fill="#94A3B8" fontSize="8">10x faster token generation</SvgText>

      <Rect x="186" y="114" width="160" height="58" rx="9" fill="#231218" stroke="#F59E0B" strokeOpacity="0.5" />
      <SvgText x="266" y="135" textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontWeight="700">Trade-Off: GPU VRAM</SvgText>
      <SvgText x="266" y="152" textAnchor="middle" fill="#94A3B8" fontSize="8">GQA shrinks KV size 4-8x</SvgText>
    </Svg>
  );
}

function LoraLowRankSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#38BDF8" c2="#8B5CF6" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#C4B5FD" fontSize="9.5" fontWeight="700">LoRA: FREEZE GIANT WEIGHTS W, TRAIN TINY A x B ADAPTER</SvgText>
      {/* Input x */}
      <Rect x="16" y="76" width="44" height="36" rx="8" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
      <SvgText x="38" y="98" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="700">x</SvgText>

      {/* Top branch: Frozen W */}
      <Path d="M 60 88 L 106 54" fill="none" stroke="#64748B" strokeWidth="1.8" markerEnd="url(#aSky)" />
      <Rect x="110" y="30" width="118" height="46" rx="10" fill="#111827" stroke="#64748B" strokeWidth="1.6" />
      <SvgText x="169" y="50" textAnchor="middle" fill="#CBD5E1" fontSize="10" fontWeight="700">Frozen W (d x d)</SvgText>
      <SvgText x="169" y="65" textAnchor="middle" fill="#64748B" fontSize="8.5">7B params locked (0 grads)</SvgText>

      {/* Bottom branch: LoRA A -> B */}
      <Path d="M 60 100 L 96 132" fill="none" stroke="#06E5C3" strokeWidth="2" markerEnd="url(#aCyan)" />
      <Rect x="100" y="106" width="56" height="46" rx="9" fill="#0B2226" stroke="#06E5C3" strokeWidth="1.8" />
      <SvgText x="128" y="126" textAnchor="middle" fill="#5EEAD4" fontSize="10" fontWeight="800">A</SvgText>
      <SvgText x="128" y="141" textAnchor="middle" fill="#94A3B8" fontSize="8">d x r</SvgText>

      <Line x1="156" y1="129" x2="180" y2="129" stroke="#06E5C3" strokeWidth="2" markerEnd="url(#aCyan)" />

      <Rect x="184" y="106" width="56" height="46" rx="9" fill="#1D1233" stroke="#8B5CF6" strokeWidth="1.8" />
      <SvgText x="212" y="126" textAnchor="middle" fill="#DDD6FE" fontSize="10" fontWeight="800">B</SvgText>
      <SvgText x="212" y="141" textAnchor="middle" fill="#94A3B8" fontSize="8">r x d</SvgText>

      {/* Sum node */}
      <Path d="M 228 54 L 274 84" fill="none" stroke="#64748B" strokeWidth="1.8" markerEnd="url(#aSky)" />
      <Path d="M 240 129 L 274 102" fill="none" stroke="#A78BFA" strokeWidth="2" markerEnd="url(#aViolet)" />
      <Circle cx="288" cy="94" r="16" fill="#131C35" stroke="#06E5C3" strokeWidth="2" />
      <SvgText x="288" y="99" textAnchor="middle" fill="#5EEAD4" fontSize="16" fontWeight="800">+</SvgText>

      <Line x1="304" y1="94" x2="322" y2="94" stroke="#06E5C3" strokeWidth="2" markerEnd="url(#aCyan)" />
      <SvgText x="336" y="98" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="700">h</SvgText>

      <SvgText x="180" y="176" textAnchor="middle" fill="#5EEAD4" fontSize="8.5" fontWeight="700">Rank r = 8 trains &lt; 1% of parameters, then merges into W at 0 latency.</SvgText>
    </Svg>
  );
}

function HybridRagRrfSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#06E5C3" c2="#8B5CF6" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#5EEAD4" fontSize="9.5" fontWeight="700">HYBRID RAG: BM25 + DENSE VECTOR -&gt; RRF -&gt; RERANKER</SvgText>
      {/* Query */}
      <Rect x="12" y="72" width="56" height="44" rx="9" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
      <SvgText x="40" y="92" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" fontWeight="700">Query</SvgText>
      <SvgText x="40" y="106" textAnchor="middle" fill="#94A3B8" fontSize="7.5">"ERR-504"</SvgText>

      {/* Dual Paths */}
      <Line x1="68" y1="84" x2="96" y2="56" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#aCyan)" />
      <Line x1="68" y1="104" x2="96" y2="132" stroke="#8B5CF6" strokeWidth="1.8" markerEnd="url(#aViolet)" />

      <Rect x="100" y="34" width="90" height="42" rx="9" fill="#0B2226" stroke="#06E5C3" />
      <SvgText x="145" y="52" textAnchor="middle" fill="#5EEAD4" fontSize="9.5" fontWeight="700">BM25 Lexical</SvgText>
      <SvgText x="145" y="66" textAnchor="middle" fill="#94A3B8" fontSize="7.5">Exact IDs & codes</SvgText>

      <Rect x="100" y="112" width="90" height="42" rx="9" fill="#1A1230" stroke="#8B5CF6" />
      <SvgText x="145" y="130" textAnchor="middle" fill="#DDD6FE" fontSize="9.5" fontWeight="700">Dense Vector</SvgText>
      <SvgText x="145" y="144" textAnchor="middle" fill="#94A3B8" fontSize="7.5">Semantic meaning</SvgText>

      {/* Merge into RRF */}
      <Line x1="190" y1="55" x2="216" y2="84" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#aCyan)" />
      <Line x1="190" y1="133" x2="216" y2="104" stroke="#8B5CF6" strokeWidth="1.8" markerEnd="url(#aViolet)" />

      <Rect x="220" y="68" width="52" height="52" rx="10" fill="#111C33" stroke="#F59E0B" strokeWidth="1.8" />
      <SvgText x="246" y="91" textAnchor="middle" fill="#FDE68A" fontSize="10" fontWeight="800">RRF</SvgText>
      <SvgText x="246" y="106" textAnchor="middle" fill="#94A3B8" fontSize="7.5">Fuse ranks</SvgText>

      <Line x1="272" y1="94" x2="290" y2="94" stroke="#F59E0B" strokeWidth="1.8" markerEnd="url(#aAmber)" />

      <Rect x="294" y="62" width="56" height="64" rx="10" fill="#0A2322" stroke="#10B981" strokeWidth="1.8" />
      <SvgText x="322" y="86" textAnchor="middle" fill="#6EE7B7" fontSize="8.5" fontWeight="800">Cross-</SvgText>
      <SvgText x="322" y="99" textAnchor="middle" fill="#6EE7B7" fontSize="8.5" fontWeight="800">Encoder</SvgText>
      <SvgText x="322" y="114" textAnchor="middle" fill="#94A3B8" fontSize="7.5">Top-5 LLM</SvgText>
    </Svg>
  );
}

// ============================================================================
// AGENTIC AI (3 SURREAL VECTOR DIAGRAMS)
// ============================================================================

function McpArchitectureSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#06E5C3" c2="#38BDF8" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#5EEAD4" fontSize="9.5" fontWeight="700">MODEL CONTEXT PROTOCOL (MCP): ONE STANDARD FOR ALL TOOLS</SvgText>

      {/* Host App */}
      <Rect x="14" y="54" width="90" height="80" rx="12" fill="#131C35" stroke="#8B5CF6" strokeWidth="2" />
      <SvgText x="59" y="80" textAnchor="middle" fill="#E9D5FF" fontSize="10" fontWeight="800">AI Host App</SvgText>
      <SvgText x="59" y="96" textAnchor="middle" fill="#94A3B8" fontSize="8">LLM + MCP Client</SvgText>
      <Rect x="26" y="106" width="66" height="18" rx="6" fill="#8B5CF6" fillOpacity="0.25" />
      <SvgText x="59" y="118" textAnchor="middle" fill="#DDD6FE" fontSize="7.5" fontWeight="700">JSON-RPC</SvgText>

      {/* Protocol Bus */}
      <Rect x="128" y="42" width="64" height="104" rx="10" fill="#0A2326" stroke="#06E5C3" strokeWidth="1.8" />
      <SvgText x="160" y="76" textAnchor="middle" fill="#5EEAD4" fontSize="10.5" fontWeight="800">MCP</SvgText>
      <SvgText x="160" y="92" textAnchor="middle" fill="#CBD5E1" fontSize="8">Tools</SvgText>
      <SvgText x="160" y="106" textAnchor="middle" fill="#CBD5E1" fontSize="8">Resources</SvgText>
      <SvgText x="160" y="120" textAnchor="middle" fill="#CBD5E1" fontSize="8">Auth</SvgText>

      <Line x1="104" y1="94" x2="124" y2="94" stroke="#06E5C3" strokeWidth="2" markerEnd="url(#aCyan)" />

      {/* Servers */}
      {[
        { y: 34, title: 'Postgres MCP Server', sub: 'Read-only SQL', c: '#38BDF8' },
        { y: 78, title: 'GitHub MCP Server', sub: 'PRs & Issues', c: '#06E5C3' },
        { y: 122, title: 'Slack / API Server', sub: 'Scoped OAuth', c: '#F59E0B' },
      ].map((srv, idx) => (
        <G key={idx}>
          <Line x1="192" y1="94" x2="220" y2={srv.y + 18} stroke={srv.c} strokeWidth="1.6" markerEnd="url(#aSky)" />
          <Rect x="224" y={srv.y} width="122" height="36" rx="9" fill="#0E1729" stroke={srv.c} />
          <SvgText x="285" y={srv.y + 15} textAnchor="middle" fill="#F8FAFC" fontSize="8.5" fontWeight="700">{srv.title}</SvgText>
          <SvgText x="285" y={srv.y + 28} textAnchor="middle" fill="#94A3B8" fontSize="7.5">{srv.sub}</SvgText>
        </G>
      ))}
    </Svg>
  );
}

function MultiAgentSupervisorSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#8B5CF6" c2="#06E5C3" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#C4B5FD" fontSize="9.5" fontWeight="700">MULTI-AGENT SUPERVISOR: ISOLATED CONTEXT PER WORKER</SvgText>
      {/* Supervisor */}
      <Rect x="108" y="28" width="144" height="42" rx="11" fill="#1A1233" stroke="#8B5CF6" strokeWidth="2" />
      <SvgText x="180" y="47" textAnchor="middle" fill="#E9D5FF" fontSize="10.5" fontWeight="800">Orchestrator / Router</SvgText>
      <SvgText x="180" y="61" textAnchor="middle" fill="#94A3B8" fontSize="8">Sends minimal task brief only</SvgText>

      {/* Branches */}
      <Line x1="140" y1="70" x2="62" y2="104" stroke="#38BDF8" strokeWidth="1.8" markerEnd="url(#aSky)" />
      <Line x1="180" y1="70" x2="180" y2="104" stroke="#06E5C3" strokeWidth="1.8" markerEnd="url(#aCyan)" />
      <Line x1="220" y1="70" x2="298" y2="104" stroke="#F59E0B" strokeWidth="1.8" markerEnd="url(#aAmber)" />

      {[
        { x: 14, t: 'Researcher', s: 'Clean ctx', c: '#38BDF8' },
        { x: 132, t: 'Coder', s: 'Sandbox', c: '#06E5C3' },
        { x: 250, t: 'Verifier', s: 'Tests', c: '#F59E0B' },
      ].map((w) => (
        <G key={w.t}>
          <Rect x={w.x} y="108" width="96" height="46" rx="10" fill="#0E1729" stroke={w.c} strokeWidth="1.6" />
          <SvgText x={w.x + 48} y="128" textAnchor="middle" fill="#FFF" fontSize="9.5" fontWeight="700">{w.t}</SvgText>
          <SvgText x={w.x + 48} y="143" textAnchor="middle" fill={w.c} fontSize="8">{w.s}</SvgText>
        </G>
      ))}
      <SvgText x="180" y="176" textAnchor="middle" fill="#94A3B8" fontSize="8.5">Handoffs pass structured JSON summaries, preventing token bloat.</SvgText>
    </Svg>
  );
}

function HitlCheckpointGraphSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#F59E0B" c2="#10B981" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#FCD34D" fontSize="9.5" fontWeight="700">HUMAN-IN-THE-LOOP (HITL) CHECKPOINT APPROVAL GATE</SvgText>

      <Rect x="14" y="64" width="70" height="44" rx="9" fill="#0F172A" stroke="#38BDF8" />
      <SvgText x="49" y="83" textAnchor="middle" fill="#7DD3FC" fontSize="9" fontWeight="700">Agent Plan</SvgText>
      <SvgText x="49" y="97" textAnchor="middle" fill="#94A3B8" fontSize="7.5">Refund $500</SvgText>

      <Line x1="84" y1="86" x2="108" y2="86" stroke="#F59E0B" strokeWidth="2" markerEnd="url(#aAmber)" />

      {/* Pause Gate */}
      <Rect x="112" y="46" width="114" height="80" rx="12" fill="#23180A" stroke="#F59E0B" strokeWidth="2" />
      <SvgText x="169" y="68" textAnchor="middle" fill="#FDE68A" fontSize="10" fontWeight="800">PAUSE &amp; SAVE</SvgText>
      <SvgText x="169" y="84" textAnchor="middle" fill="#FCD34D" fontSize="8.5">Checkpoint State</SvgText>
      <SvgText x="169" y="100" textAnchor="middle" fill="#CBD5E1" fontSize="8">Wait for Human</SvgText>
      <SvgText x="169" y="114" textAnchor="middle" fill="#CBD5E1" fontSize="8">Approve / Reject</SvgText>

      {/* Approve */}
      <Line x1="226" y1="70" x2="262" y2="54" stroke="#10B981" strokeWidth="2" markerEnd="url(#aGreen)" />
      <Rect x="266" y="34" width="80" height="36" rx="9" fill="#0A2322" stroke="#10B981" />
      <SvgText x="306" y="50" textAnchor="middle" fill="#6EE7B7" fontSize="9" fontWeight="700">APPROVED</SvgText>
      <SvgText x="306" y="63" textAnchor="middle" fill="#94A3B8" fontSize="7.5">Execute Write</SvgText>

      {/* Reject */}
      <Line x1="226" y1="102" x2="262" y2="122" stroke="#F43F5E" strokeWidth="2" markerEnd="url(#aRose)" />
      <Rect x="266" y="106" width="80" height="36" rx="9" fill="#2A0F1A" stroke="#F43F5E" />
      <SvgText x="306" y="122" textAnchor="middle" fill="#FDA4AF" fontSize="9" fontWeight="700">REJECTED</SvgText>
      <SvgText x="306" y="135" textAnchor="middle" fill="#94A3B8" fontSize="7.5">Safe Rollback</SvgText>

      <SvgText x="180" y="172" textAnchor="middle" fill="#94A3B8" fontSize="8.5">Never let autonomous agents run irreversible writes without a checkpoint gate.</SvgText>
    </Svg>
  );
}

// ============================================================================
// MLOPS & SERVING (4 SURREAL VECTOR DIAGRAMS)
// ============================================================================

function FeatureStoreSkewSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#F97316" c2="#06E5C3" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#FDBA74" fontSize="9.5" fontWeight="700">FEATURE STORE: ZERO TRAINING-SERVING SKEW</SvgText>

      {/* Single Transform Source */}
      <Rect x="14" y="66" width="88" height="56" rx="10" fill="#131C35" stroke="#38BDF8" strokeWidth="1.8" />
      <SvgText x="58" y="88" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" fontWeight="800">1 Feature</SvgText>
      <SvgText x="58" y="102" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" fontWeight="800">Definition</SvgText>
      <SvgText x="58" y="115" textAnchor="middle" fill="#94A3B8" fontSize="7.5">7d_avg_spend</SvgText>

      <Line x1="102" y1="82" x2="136" y2="56" stroke="#8B5CF6" strokeWidth="2" markerEnd="url(#aViolet)" />
      <Line x1="102" y1="106" x2="136" y2="132" stroke="#06E5C3" strokeWidth="2" markerEnd="url(#aCyan)" />

      {/* Offline Store */}
      <Rect x="140" y="30" width="206" height="48" rx="10" fill="#1B1230" stroke="#8B5CF6" strokeWidth="1.6" />
      <SvgText x="243" y="49" textAnchor="middle" fill="#DDD6FE" fontSize="9.5" fontWeight="800">OFFLINE STORE (Parquet / BigQuery)</SvgText>
      <SvgText x="243" y="64" textAnchor="middle" fill="#94A3B8" fontSize="8">Point-in-time joins for batch model training</SvgText>

      {/* Online Store */}
      <Rect x="140" y="106" width="206" height="48" rx="10" fill="#0A2326" stroke="#06E5C3" strokeWidth="1.6" />
      <SvgText x="243" y="125" textAnchor="middle" fill="#5EEAD4" fontSize="9.5" fontWeight="800">ONLINE STORE (Redis / DynamoDB)</SvgText>
      <SvgText x="243" y="140" textAnchor="middle" fill="#94A3B8" fontSize="8">&lt; 5ms real-time inference lookup at serving</SvgText>

      <SvgText x="180" y="177" textAnchor="middle" fill="#6EE7B7" fontSize="8.5">Same transform feeds both stores so live features match training exactly.</SvgText>
    </Svg>
  );
}

function PagedAttentionVllmSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#F43F5E" c2="#06E5C3" />
      <CanvasAura />
      {/* Naive Contiguous VRAM */}
      <SvgText x="14" y="18" fill="#FDA4AF" fontSize="9.5" fontWeight="700">NAIVE CONTIGUOUS KV VRAM (~60% WASTED RESERVED SLOTS)</SvgText>
      <Rect x="14" y="26" width="332" height="36" rx="8" fill="#1A0E14" stroke="#F43F5E" strokeOpacity="0.5" />
      <Rect x="20" y="32" width="66" height="24" rx="4" fill="#F43F5E" />
      <SvgText x="53" y="47" textAnchor="middle" fill="#FFF" fontSize="8.5" fontWeight="700">Req A Used</SvgText>
      <Rect x="90" y="32" width="110" height="24" rx="4" fill="#334155" stroke="#64748B" strokeDasharray="3,2" />
      <SvgText x="145" y="47" textAnchor="middle" fill="#94A3B8" fontSize="8">Wasted Reserved</SvgText>
      <Rect x="206" y="32" width="52" height="24" rx="4" fill="#F59E0B" />
      <SvgText x="232" y="47" textAnchor="middle" fill="#0B1120" fontSize="8.5" fontWeight="700">Req B</SvgText>
      <Rect x="262" y="32" width="78" height="24" rx="4" fill="#334155" stroke="#64748B" strokeDasharray="3,2" />
      <SvgText x="301" y="47" textAnchor="middle" fill="#94A3B8" fontSize="8">Wasted</SvgText>

      {/* PagedAttention vLLM */}
      <SvgText x="14" y="88" fill="#5EEAD4" fontSize="9.5" fontWeight="700">PAGEDATTENTION (vLLM): NON-CONTIGUOUS 4KB KV BLOCKS (96% FULL)</SvgText>
      <Rect x="14" y="96" width="332" height="44" rx="8" fill="#0A2226" stroke="#06E5C3" strokeWidth="1.6" />
      {[
        { l: 'A1', c: '#06E5C3' },
        { l: 'B1', c: '#8B5CF6' },
        { l: 'A2', c: '#06E5C3' },
        { l: 'C1', c: '#38BDF8' },
        { l: 'B2', c: '#8B5CF6' },
        { l: 'C2', c: '#38BDF8' },
        { l: 'A3', c: '#06E5C3' },
        { l: 'D1', c: '#F59E0B' },
      ].map((blk, i) => (
        <G key={blk.l}>
          <Rect x={20 + i * 40} y="104" width="36" height="28" rx="5" fill={blk.c} fillOpacity="0.88" />
          <SvgText x={38 + i * 40} y="122" textAnchor="middle" fill="#050C16" fontSize="9" fontWeight="800">{blk.l}</SvgText>
        </G>
      ))}
      <SvgText x="180" y="164" textAnchor="middle" fill="#6EE7B7" fontSize="8.5" fontWeight="700">OS-style virtual paging packs 3-4x more concurrent requests per GPU.</SvgText>
    </Svg>
  );
}

function CanaryRolloutTrafficSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#06E5C3" c2="#F59E0B" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#5EEAD4" fontSize="9.5" fontWeight="700">CANARY ROLLOUT WITH AUTOMATED ERROR-BUDGET ROLLBACK</SvgText>

      <Rect x="14" y="68" width="76" height="46" rx="10" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
      <SvgText x="52" y="88" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" fontWeight="700">Router</SvgText>
      <SvgText x="52" y="102" textAnchor="middle" fill="#94A3B8" fontSize="7.5">100% Traffic</SvgText>

      {/* 95% Stable */}
      <Line x1="90" y1="80" x2="146" y2="54" stroke="#10B981" strokeWidth="2.8" markerEnd="url(#aGreen)" />
      <SvgText x="112" y="57" fill="#6EE7B7" fontSize="9" fontWeight="700">95%</SvgText>
      <Rect x="150" y="32" width="112" height="44" rx="10" fill="#0A2322" stroke="#10B981" strokeWidth="1.6" />
      <SvgText x="206" y="51" textAnchor="middle" fill="#6EE7B7" fontSize="9.5" fontWeight="800">Model v1 (Stable)</SvgText>
      <SvgText x="206" y="65" textAnchor="middle" fill="#94A3B8" fontSize="8">P99: 42ms | Err: 0.1%</SvgText>

      {/* 5% Canary */}
      <Line x1="90" y1="102" x2="146" y2="128" stroke="#F59E0B" strokeWidth="1.8" markerEnd="url(#aAmber)" />
      <SvgText x="112" y="128" fill="#FDE68A" fontSize="9" fontWeight="700">5%</SvgText>
      <Rect x="150" y="106" width="112" height="44" rx="10" fill="#23180A" stroke="#F59E0B" strokeWidth="1.6" />
      <SvgText x="206" y="125" textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontWeight="800">Model v2 (Canary)</SvgText>
      <SvgText x="206" y="139" textAnchor="middle" fill="#FDA4AF" fontSize="8">Monitor P99 &amp; Errors</SvgText>

      {/* Gate */}
      <Line x1="262" y1="128" x2="282" y2="96" stroke="#F59E0B" strokeWidth="1.6" markerEnd="url(#aAmber)" />
      <Rect x="284" y="48" width="66" height="86" rx="10" fill="#131C35" stroke="#8B5CF6" />
      <SvgText x="317" y="72" textAnchor="middle" fill="#6EE7B7" fontSize="8.5" fontWeight="700">OK -&gt;</SvgText>
      <SvgText x="317" y="84" textAnchor="middle" fill="#CBD5E1" fontSize="8">100% v2</SvgText>
      <Line x1="294" y1="92" x2="340" y2="92" stroke="#334155" />
      <SvgText x="317" y="108" textAnchor="middle" fill="#FDA4AF" fontSize="8.5" fontWeight="700">Spike -&gt;</SvgText>
      <SvgText x="317" y="121" textAnchor="middle" fill="#FECDD3" fontSize="8">0% v2</SvgText>
    </Svg>
  );
}

function DriftDistributionShiftSvg() {
  return (
    <Svg width="100%" height="100%" viewBox={VB} preserveAspectRatio="xMidYMid meet">
      <AuroraBackdrop c1="#38BDF8" c2="#F43F5E" />
      <CanvasAura />
      <SvgText x="14" y="18" fill="#FDA4AF" fontSize="9.5" fontWeight="700">COVARIATE DRIFT: PRODUCTION INPUTS SHIFTED FROM TRAINING</SvgText>
      <Line x1="26" y1="150" x2="334" y2="150" stroke="#475569" strokeWidth="1.4" />

      {/* Training Distribution */}
      <Path
        d="M 38 150 C 78 150 94 46 132 46 C 170 46 186 150 226 150 Z"
        fill="#06E5C3"
        fillOpacity="0.2"
        stroke="#06E5C3"
        strokeWidth="2.4"
      />
      <SvgText x="112" y="38" textAnchor="middle" fill="#5EEAD4" fontSize="9" fontWeight="700">Training P(X)</SvgText>

      {/* Shifted Production Distribution */}
      <Path
        d="M 134 150 C 174 150 190 54 228 54 C 266 54 282 150 322 150 Z"
        fill="#F43F5E"
        fillOpacity="0.22"
        stroke="#F43F5E"
        strokeWidth="2.4"
      />
      <SvgText x="248" y="44" textAnchor="middle" fill="#FDA4AF" fontSize="9" fontWeight="700">Live Production Q(X)</SvgText>

      {/* Shift Arrow */}
      <Line x1="138" y1="86" x2="218" y2="86" stroke="#FDE68A" strokeWidth="2" markerEnd="url(#aAmber)" />
      <Rect x="150" y="68" width="60" height="16" rx="5" fill="#23180A" stroke="#F59E0B" />
      <SvgText x="180" y="79" textAnchor="middle" fill="#FDE68A" fontSize="8" fontWeight="800">PSI = 0.34</SvgText>

      <SvgText x="180" y="172" textAnchor="middle" fill="#CBD5E1" fontSize="8.5">PSI &gt; 0.25 signals major drift; trigger retraining before accuracy crashes.</SvgText>
    </Svg>
  );
}

export function renderExtendedDomainSvg(template: ConceptDiagramTemplate): React.ReactElement | null {
  switch (template) {
    case 'gil-threads-vs-processes':
      return <GilThreadsVsProcessesSvg />;
    case 'memory-refcount-gc':
      return <MemoryRefcountGcSvg />;
    case 'mutable-binding-heap':
      return <MutableBindingHeapSvg />;
    case 'hash-table-dict':
      return <HashTableDictSvg />;
    case 'asyncio-event-loop':
      return <AsyncioEventLoopSvg />;
    case 'ab-testing-srm':
      return <AbTestingSrmSvg />;
    case 'causal-did':
      return <CausalDidSvg />;
    case 'time-series-decomp':
      return <TimeSeriesDecompSvg />;
    case 'sql-window-frame':
      return <SqlWindowFrameSvg />;
    case 'kmeans-clusters':
      return <KmeansClustersSvg />;
    case 'roc-pr-curves':
      return <RocPrCurvesSvg />;
    case 'shap-waterfall':
      return <ShapWaterfallSvg />;
    case 'cv-leakage-split':
      return <CvLeakageSplitSvg />;
    case 'rl-mdp-loop':
      return <RlMdpLoopSvg />;
    case 'embedding-vector-space':
      return <EmbeddingVectorSpaceSvg />;
    case 'tokenization-bpe':
      return <TokenizationBpeSvg />;
    case 'kv-cache-prefill':
      return <KvCachePrefillSvg />;
    case 'lora-low-rank':
      return <LoraLowRankSvg />;
    case 'hybrid-rag-rrf':
      return <HybridRagRrfSvg />;
    case 'mcp-architecture':
      return <McpArchitectureSvg />;
    case 'multi-agent-supervisor':
      return <MultiAgentSupervisorSvg />;
    case 'hitl-checkpoint-graph':
      return <HitlCheckpointGraphSvg />;
    case 'feature-store-skew':
      return <FeatureStoreSkewSvg />;
    case 'paged-attention-vllm':
      return <PagedAttentionVllmSvg />;
    case 'canary-rollout-traffic':
      return <CanaryRolloutTrafficSvg />;
    case 'drift-distribution-shift':
      return <DriftDistributionShiftSvg />;
    default:
      return null;
  }
}
