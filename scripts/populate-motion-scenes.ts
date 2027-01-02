import fs from 'node:fs';
import path from 'node:path';
import {
  MotionSceneSpecSchema,
  type MotionAccent,
  type MotionBeat,
  type MotionNodeIcon,
  type MotionSceneSpec,
} from '../packages/shared/src/schemas/domain';

interface LessonRow {
  id: string;
  domain_slug: string;
  sort_order: number;
  level: number | null;
  module_name: string | null;
  kicker: string;
  title: string;
  fact_summary: string;
  how_to_read: string | null;
  action_step: string | null;
  key_takeaways: string[] | null;
  production_trap: string;
  diagram_spec_json: Record<string, any>;
}

function loadApiEnv(): Record<string, string> {
  const envPath = path.resolve(__dirname, '../apps/api/.env');
  const out: Record<string, string> = {};
  for (const raw of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const eq = line.indexOf('=');
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    out[k] = v;
  }
  return out;
}

function clean(s: string | null | undefined, max = 110): string {
  const t = (s ?? '')
    .replace(/\*\*/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[—–]/g, ', ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return sp > max * 0.55 ? cut.slice(0, sp).replace(/[,;:\-]+$/, '') : cut;
}

function firstSentence(s: string | null | undefined, max = 108): string {
  const t = clean(s, 220);
  const m = t.match(/^[^.!?]+[.!?]/);
  const base = m ? m[0].trim() : t;
  return clean(base, max);
}

function splitHeadline(text: string): { white: string; accent: string } {
  const words = clean(text, 44).split(' ').filter(Boolean);
  if (words.length <= 2) {
    return { white: words[0] ?? 'Core Concept', accent: words[1] ?? 'in action.' };
  }
  const mid = Math.max(1, Math.ceil(words.length * 0.5));
  return {
    white: words.slice(0, mid).join(' '),
    accent: words.slice(mid).join(' '),
  };
}

function shortLabel(text: string, max = 13): string {
  const t = clean(text, max);
  return t.length > max ? t.slice(0, max) : t;
}

/* ============================================================================
 * Hand-Crafted Flagship Curious-Stack Motion Reels (All 7 Domains)
 * ========================================================================== */

function getFlagshipMotionScene(row: LessonRow): MotionSceneSpec | null {
  const titleLower = row.title.toLowerCase();
  const slug = row.domain_slug;

  // 1. PYTHON: Core Data Types (Dual Compare: list vs dict/set)
  if (slug === 'python' && titleLower.includes('core data types')) {
    return {
      archetype: 'dual-compare',
      categoryBadge: 'PYTHON',
      panels: [
        {
          id: 'list_panel',
          title: 'LIST [ ]',
          accent: 'amber',
          leftLabels: ['item 0', 'item 1', 'item n'],
          centerLabel: 'Linear Scan',
          centerIcon: 'layers',
          rightLabels: ['match?', 'match?', 'found!'],
          bottomNote: 'checks one by one: O(n)',
          singleActivePath: true,
        },
        {
          id: 'hash_panel',
          title: 'DICT / SET { }',
          accent: 'emerald',
          leftLabels: ['key A', 'key B', 'key C'],
          centerLabel: 'Hash Table',
          centerIcon: 'bolt',
          rightLabels: ['slot 12', 'slot 47', 'slot 89'],
          bottomNote: 'jumps straight to slot: O(1)',
          hasLock: false,
        },
      ],
      beats: [
        {
          beatNumber: 1,
          headlineWhite: 'List vs Dict and Set.',
          headlineAccent: 'Speed comes from layout.',
          accent: 'cyan',
          narration: 'Lists store items in order, while dicts and sets jump directly by hash.',
          durationMs: 4200,
          focusIds: ['list_panel', 'hash_panel'],
          panelSubtitles: {
            list_panel: 'ordered array · indexed by position',
            hash_panel: 'hash table · indexed by key',
          },
          readout: {
            label: 'Four built-in Python containers:',
            value: 'list  tuple  dict  set',
            badge: 'Core 4',
            tone: 'cyan',
          },
        },
        {
          beatNumber: 2,
          headlineWhite: 'Checking x in list',
          headlineAccent: 'scans every item.',
          accent: 'amber',
          narration: 'Searching a list checks elements one by one until it finds a match.',
          durationMs: 4300,
          focusIds: ['list_panel'],
          panelSubtitles: {
            list_panel: 'scans up to 1,000,000 elements',
            hash_panel: 'waits idle',
          },
          readout: {
            label: 'Membership check on 1M items:',
            value: 'x in user_list  ->  O(n)',
            badge: 'slow scan',
            tone: 'amber',
          },
        },
        {
          beatNumber: 3,
          headlineWhite: 'A dict or set hashes',
          headlineAccent: 'straight to memory.',
          accent: 'emerald',
          narration: 'Python computes hash(key) and lands directly on the target memory slot in one step.',
          durationMs: 4500,
          focusIds: ['hash_panel'],
          panelSubtitles: {
            list_panel: 'linear scan',
            hash_panel: 'hash(key) -> direct memory bucket',
          },
          readout: {
            label: 'Membership check on 1M items:',
            value: 'x in user_set   ->  O(1)',
            badge: '10,000x faster',
            tone: 'emerald',
          },
        },
        {
          beatNumber: 4,
          headlineWhite: 'A list inside a loop',
          headlineAccent: 'creates O(n^2) stalls.',
          accent: 'rose',
          narration: 'Running membership checks against a list inside a loop silently turns linear work quadratic.',
          durationMs: 4600,
          focusIds: ['list_panel'],
          overlays: [{ type: 'alert', targetId: 'list_panel', tone: 'rose' }],
          panelSubtitles: {
            list_panel: 'nested scan stalls production APIs',
            hash_panel: 'convert once: seen = set(items)',
          },
          readout: {
            label: 'Hidden production latency trap:',
            value: 'O(n * m) CPU freeze',
            badge: 'avoid',
            tone: 'rose',
          },
        },
        {
          beatNumber: 5,
          headlineWhite: 'Remember it:',
          headlineAccent: 'list for order, set for lookup.',
          accent: 'emerald',
          narration: 'Use list or tuple for sequences, dict for key lookup, and set for unique membership.',
          durationMs: 4500,
          focusIds: ['list_panel', 'hash_panel'],
          overlays: [{ type: 'check', targetId: 'hash_panel', tone: 'emerald' }],
          panelSubtitles: {
            list_panel: 'list: ordered · tuple: immutable',
            hash_panel: 'dict: k -> v · set: unique O(1)',
          },
          readout: {
            label: 'Rule of thumb:',
            value: 'Convert lookup lists to set()',
            badge: 'O(1) safe',
            tone: 'emerald',
          },
        },
      ],
    };
  }

  // 2. PYTHON MUTABILITY / COPY / DEFAULT ARGUMENTS -> Live Memory Pointer Rewiring!
  if (
    slug === 'python' &&
    (titleLower.includes('shallow') ||
      titleLower.includes('mutab') ||
      titleLower.includes('binding') ||
      titleLower.includes('copy') ||
      titleLower.includes('default'))
  ) {
    return {
      archetype: 'memory-pointers',
      categoryBadge: 'PYTHON MEMORY',
      groupLeftLabel: 'NAMES (STACK)',
      groupRightLabel: 'OBJECTS (HEAP)',
      memorySlots: [
        { id: 'var_a', side: 'stack', label: 'original', value: 'ref -> 0x7f1a', accent: 'sky' },
        { id: 'var_b', side: 'stack', label: 'alias / copy', value: 'ref -> 0x7f1a', accent: 'amber' },
        { id: 'heap_1', side: 'heap', label: 'list', address: '0x7f1a', value: '[[1, 2], [3]]', accent: 'cyan' },
        { id: 'heap_2', side: 'heap', label: 'clone', address: '0x9c4d', value: '[[1, 2], [3]]', accent: 'emerald' },
      ],
      beats: [
        {
          beatNumber: 1,
          headlineWhite: 'Variables do not hold',
          headlineAccent: 'values. They hold pointers.',
          accent: 'sky',
          narration: 'In Python, assigning a variable binds a name to an object living on the heap.',
          durationMs: 4200,
          focusIds: ['var_a', 'heap_1'],
          memoryLinks: [{ from: 'var_a', to: 'heap_1', tone: 'sky', label: 'binds' }],
          readout: {
            label: 'Heap object created:',
            value: 'id(original[0]) = 0x7f1a',
            badge: '1 object',
            tone: 'sky',
          },
        },
        {
          beatNumber: 2,
          headlineWhite: 'A shallow copy still',
          headlineAccent: 'shares inner lists.',
          accent: 'amber',
          narration: 'copy.copy duplicates only the outer shell, so both names point to the same nested list.',
          durationMs: 4400,
          focusIds: ['var_a', 'var_b', 'heap_1'],
          memoryLinks: [
            { from: 'var_a', to: 'heap_1', tone: 'sky' },
            { from: 'var_b', to: 'heap_1', tone: 'amber', label: 'shared!' },
          ],
          readout: {
            label: 'Identity check:',
            value: 'original[0] is copy[0] == True',
            badge: 'aliased',
            tone: 'amber',
          },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Mutate one, and you',
          headlineAccent: 'corrupt both silently.',
          accent: 'rose',
          narration: 'Appending 99 through the copy mutates the shared heap list inside the original object.',
          durationMs: 4500,
          focusIds: ['var_a', 'var_b', 'heap_1'],
          dangerIds: ['var_a', 'var_b', 'heap_1'],
          memoryLinks: [
            { from: 'var_a', to: 'heap_1', tone: 'rose' },
            { from: 'var_b', to: 'heap_1', tone: 'rose', label: 'mutated!' },
          ],
          memoryValues: { heap_1: '[[1, 2, 99], [3]]' },
          overlays: [{ type: 'alert', targetId: 'heap_1', tone: 'rose' }],
          readout: {
            label: 'Unexpected original[0] value:',
            value: '[1, 2, 99]  (leaked!)',
            badge: 'data bug',
            tone: 'rose',
          },
        },
        {
          beatNumber: 4,
          headlineWhite: 'Deep copy allocates',
          headlineAccent: 'isolated heap memory.',
          accent: 'emerald',
          narration: 'copy.deepcopy recursively clones every nested container into its own independent address.',
          durationMs: 4500,
          focusIds: ['var_a', 'var_b', 'heap_1', 'heap_2'],
          successIds: ['var_b', 'heap_2'],
          memoryLinks: [
            { from: 'var_a', to: 'heap_1', tone: 'sky' },
            { from: 'var_b', to: 'heap_2', tone: 'emerald', label: 'isolated' },
          ],
          memoryValues: { var_b: 'ref -> 0x9c4d', heap_1: '[[1, 2], [3]]', heap_2: '[[1, 2, 99], [3]]' },
          overlays: [{ type: 'check', targetId: 'heap_2', tone: 'emerald' }],
          readout: {
            label: 'Safe isolation verified:',
            value: 'original[0] is copy[0] == False',
            badge: 'isolated',
            tone: 'emerald',
          },
        },
      ],
    };
  }

  // 3. DATA SCIENCE: Poisson vs Binomial Distribution (Dual Compare!)
  if (slug === 'data-science' && titleLower.includes('poisson')) {
    return {
      archetype: 'dual-compare',
      categoryBadge: 'PROBABILITY',
      panels: [
        {
          id: 'binomial',
          title: 'BINOMIAL (n, p)',
          accent: 'amber',
          leftLabels: ['Try 1', 'Try 2', 'Try n'],
          centerLabel: 'Fixed Trials',
          centerIcon: 'filter',
          rightLabels: ['click', 'miss', 'k hits'],
          bottomNote: 'hard ceiling: max k = n',
          singleActivePath: false,
        },
        {
          id: 'poisson',
          title: 'POISSON (RATE)',
          accent: 'emerald',
          leftLabels: ['00:12', '00:29', '00:54'],
          centerLabel: 'Rate Window',
          centerIcon: 'clock',
          rightLabels: ['err 1', 'err 2', 'err k'],
          bottomNote: 'open interval: no upper cap',
          hasLock: false,
        },
      ],
      beats: [
        {
          beatNumber: 1,
          headlineWhite: 'Binomial vs Poisson.',
          headlineAccent: 'Both count events.',
          accent: 'cyan',
          narration: 'Both distributions count how many events happen, but their boundaries are completely different.',
          durationMs: 4200,
          focusIds: ['binomial', 'poisson'],
          panelSubtitles: {
            binomial: 'counts successes in n fixed trials',
            poisson: 'counts arrivals in open time or space',
          },
          readout: {
            label: 'First diagnostic question:',
            value: 'Is there a fixed ceiling n?',
            badge: 'Key Split',
            tone: 'cyan',
          },
        },
        {
          beatNumber: 2,
          headlineWhite: 'Binomial requires a',
          headlineAccent: 'fixed number of tries.',
          accent: 'amber',
          narration: 'In 1,000 ad impressions, clicks can never exceed 1,000, so every trial has a yes or no outcome.',
          durationMs: 4400,
          focusIds: ['binomial'],
          panelSubtitles: {
            binomial: '1,000 ad views -> how many clicked?',
            poisson: 'open window',
          },
          readout: {
            label: 'Binomial mean and variance:',
            value: 'E[X] = n*p   Var = n*p*(1-p)',
            badge: 'capped at n',
            tone: 'amber',
          },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Poisson counts arrivals',
          headlineAccent: 'in an open window.',
          accent: 'emerald',
          narration: 'Server errors per minute have no fixed trial count, only an average arrival rate lambda.',
          durationMs: 4500,
          focusIds: ['poisson'],
          panelSubtitles: {
            binomial: 'fixed n trials',
            poisson: 'next 60 sec -> how many 500 errors?',
          },
          readout: {
            label: 'Poisson signature property:',
            value: 'Mean = Variance = lambda',
            badge: 'open rate',
            tone: 'emerald',
          },
        },
        {
          beatNumber: 4,
          headlineWhite: 'Watch out when',
          headlineAccent: 'variance exceeds mean.',
          accent: 'rose',
          narration: 'If clustered error spikes push variance far above the mean, Poisson underestimates tail outages.',
          durationMs: 4600,
          focusIds: ['poisson'],
          overlays: [{ type: 'alert', targetId: 'poisson', tone: 'rose' }],
          panelSubtitles: {
            binomial: 'n fixed',
            poisson: 'overdispersion: Var >> Mean!',
          },
          readout: {
            label: 'Overdispersed traffic fix:',
            value: 'Switch to Negative Binomial',
            badge: 'prod trap',
            tone: 'rose',
          },
        },
        {
          beatNumber: 5,
          headlineWhite: 'Remember it:',
          headlineAccent: 'fixed n = Binomial, rate = Poisson.',
          accent: 'emerald',
          narration: 'Pick Binomial when trials are bounded by n, and Poisson when events arrive over open intervals.',
          durationMs: 4400,
          focusIds: ['binomial', 'poisson'],
          overlays: [{ type: 'check', targetId: 'poisson', tone: 'emerald' }],
          panelSubtitles: {
            binomial: 'fixed n trials (ad clicks, flips)',
            poisson: 'rate lambda / interval (API errors)',
          },
          readout: {
            label: 'Limit bridge:',
            value: 'Large n, tiny p -> Poisson(n*p)',
            badge: 'Interview Key',
            tone: 'emerald',
          },
        },
      ],
    };
  }

  // 4. MACHINE LEARNING: Bias-Variance Trade-off (Signal Curve!)
  if (slug === 'ml' && titleLower.includes('bias')) {
    return {
      archetype: 'signal-curve',
      categoryBadge: 'MACHINE LEARNING',
      xAxisLabel: 'Model Complexity (Low -> High)',
      yAxisLabel: 'Error',
      curves: [
        {
          id: 'train',
          label: 'Train Error',
          accent: 'sky',
          points: [
            [8, 76],
            [22, 54],
            [38, 34],
            [52, 20],
            [70, 10],
            [92, 4],
          ],
        },
        {
          id: 'val',
          label: 'Validation Error',
          accent: 'rose',
          points: [
            [8, 82],
            [22, 60],
            [38, 38],
            [52, 27],
            [70, 42],
            [92, 74],
          ],
        },
      ],
      beats: [
        {
          beatNumber: 1,
          headlineWhite: 'More complexity lowers',
          headlineAccent: 'train error, not test error.',
          accent: 'cyan',
          narration: 'As a model grows more complex, training error drops steadily while validation error forms a U-shape.',
          durationMs: 4300,
          focusIds: ['train', 'val'],
          curveMarkerX: 52,
          curveCallout: 'Optimal sweet spot',
          readout: {
            label: 'Error decomposition:',
            value: 'Total = Bias^2 + Variance + Noise',
            badge: 'Core Law',
            tone: 'cyan',
          },
        },
        {
          beatNumber: 2,
          headlineWhite: 'Left side: High Bias',
          headlineAccent: 'means underfitting.',
          accent: 'amber',
          narration: 'When a model is too simple, both training and validation errors stay painfully high.',
          durationMs: 4400,
          focusIds: ['train', 'val'],
          curveMarkerX: 16,
          curveHighlightRange: [6, 28],
          curveCallout: 'High Bias (Underfit)',
          readout: {
            label: 'Diagnostic telemetry:',
            value: 'Train 32%  |  Val 34%',
            badge: 'add capacity',
            tone: 'amber',
          },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Right side: High Variance',
          headlineAccent: 'means memorization.',
          accent: 'rose',
          narration: 'Over-complex models memorize training noise, causing a huge gap against validation error.',
          durationMs: 4500,
          focusIds: ['val'],
          curveMarkerX: 86,
          curveHighlightRange: [70, 96],
          curveCallout: 'High Variance (Overfit)',
          readout: {
            label: 'Diagnostic telemetry:',
            value: 'Train 1%   |  Val 29%',
            badge: 'regularize',
            tone: 'rose',
          },
        },
        {
          beatNumber: 4,
          headlineWhite: 'Fix high variance with',
          headlineAccent: 'more data or L2 decay.',
          accent: 'emerald',
          narration: 'Close the generalization gap using regularization, dropout, early stopping, or fresh labeled data.',
          durationMs: 4500,
          focusIds: ['train', 'val'],
          curveMarkerX: 52,
          curveHighlightRange: [44, 60],
          curveCallout: 'Min Validation Error',
          readout: {
            label: 'Target operating zone:',
            value: 'Train 7%   |  Val 9%',
            badge: 'generalizes',
            tone: 'emerald',
          },
        },
      ],
    };
  }

  // 5. AI: Perceptrons & Activation Functions (Flow Network!)
  if (slug === 'ai' && titleLower.includes('perceptron')) {
    return {
      archetype: 'flow-network',
      categoryBadge: 'NEURAL NETWORKS',
      groupLeftLabel: 'INPUTS (X)',
      nodes: [
        { id: 'x1', label: 'x1 * w1', icon: 'spark', col: 0, row: 0, accent: 'sky' },
        { id: 'x2', label: 'x2 * w2', icon: 'spark', col: 0, row: 1, accent: 'sky' },
        { id: 'x3', label: 'bias b', icon: 'key', col: 0, row: 2, accent: 'violet' },
        { id: 'neuron', label: 'Sum + ReLU', sublabel: 'max(0, z)', icon: 'brain', col: 1, row: 1, accent: 'cyan' },
        { id: 'out_ok', label: 'Active Signal', icon: 'bolt', col: 2, row: 0, accent: 'emerald' },
        { id: 'out_dead', label: 'Dead Neuron', icon: 'alert' as any, col: 2, row: 2, accent: 'rose' },
      ].map((n) => ({ ...n, icon: (n.id === 'out_dead' ? 'cpu' : n.icon) as MotionNodeIcon })),
      edges: [
        { id: 'e1', from: 'x1', to: 'neuron' },
        { id: 'e2', from: 'x2', to: 'neuron' },
        { id: 'e3', from: 'x3', to: 'neuron' },
        { id: 'e_ok', from: 'neuron', to: 'out_ok' },
        { id: 'e_dead', from: 'neuron', to: 'out_dead' },
      ],
      beats: [
        {
          beatNumber: 1,
          headlineWhite: 'A neuron multiplies,',
          headlineAccent: 'sums, then bends space.',
          accent: 'cyan',
          narration: 'Every perceptron computes a weighted sum z, then applies a nonlinear activation function.',
          durationMs: 4200,
          focusIds: ['x1', 'x2', 'x3', 'neuron'],
          activeEdges: [
            { edgeId: 'e1', packetLabel: 'w1*x1', tone: 'sky' },
            { edgeId: 'e2', tone: 'sky' },
            { edgeId: 'e3', tone: 'violet' },
          ],
          readout: {
            label: 'Forward pass equation:',
            value: 'y = activation(w . x + b)',
            badge: 'Perceptron',
            tone: 'cyan',
          },
        },
        {
          beatNumber: 2,
          headlineWhite: 'Without nonlinearity,',
          headlineAccent: '100 layers collapse to 1.',
          accent: 'amber',
          narration: 'Stacking purely linear layers reduces mathematically to a single straight-line matrix multiply.',
          durationMs: 4400,
          focusIds: ['neuron', 'out_ok'],
          activeEdges: [{ edgeId: 'e_ok', packetLabel: 'ReLU(z)', tone: 'emerald' }],
          readout: {
            label: 'ReLU activation:',
            value: 'f(z) = max(0, z)   grad = 1',
            badge: 'nonlinear',
            tone: 'emerald',
          },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Negative z kills',
          headlineAccent: 'the gradient to zero.',
          accent: 'rose',
          narration: 'If a large learning rate pushes weights negative, ReLU outputs zero forever and stops learning.',
          durationMs: 4500,
          focusIds: ['neuron', 'out_dead'],
          dangerIds: ['out_dead'],
          activeEdges: [{ edgeId: 'e_dead', wireTag: 'grad = 0.000', tone: 'rose' }],
          overlays: [{ type: 'alert', targetId: 'out_dead', tone: 'rose' }],
          readout: {
            label: 'Dying ReLU failure:',
            value: 'z < 0  =>  df/dz = 0.0',
            badge: 'stuck dead',
            tone: 'rose',
          },
        },
        {
          beatNumber: 4,
          headlineWhite: 'Modern LLMs use',
          headlineAccent: 'GELU and SwiGLU instead.',
          accent: 'emerald',
          narration: 'Smooth activations like GELU and SwiGLU preserve non-zero gradients near zero for stable deep training.',
          durationMs: 4500,
          focusIds: ['x1', 'x2', 'neuron', 'out_ok'],
          successIds: ['neuron', 'out_ok'],
          activeEdges: [
            { edgeId: 'e1', tone: 'emerald' },
            { edgeId: 'e_ok', packetLabel: 'SwiGLU', tone: 'emerald' },
          ],
          overlays: [{ type: 'check', targetId: 'out_ok', tone: 'emerald' }],
          readout: {
            label: 'Transformer FFN standard:',
            value: 'SwiGLU / GELU  -> smooth grad',
            badge: 'stable',
            tone: 'emerald',
          },
        },
      ],
    };
  }

  // 6. EMBEDDINGS & COSINE SIMILARITY (User's exact example! Text -> Tokens -> Vectors -> Cosine)
  if (titleLower.includes('embedding') || titleLower.includes('cosine') || titleLower.includes('representation learning')) {
    return {
      archetype: 'vector-stage',
      categoryBadge: 'EMBEDDINGS',
      vectorData: {
        rawInput: '"Python GIL"  vs  "CPython Lock"',
        tokens: [
          { text: 'Python', id: '#11428', accent: 'cyan' },
          { text: 'GIL', id: '#39041', accent: 'violet' },
          { text: 'Lock', id: '#8204', accent: 'emerald' },
        ],
        vectors: [
          { id: 'v1', label: 'Python GIL', accent: 'cyan', dims: [0.84, 0.72, -0.14, 0.63], x: 74, y: 78 },
          { id: 'v2', label: 'CPython Lock', accent: 'emerald', dims: [0.81, 0.69, -0.11, 0.66], x: 84, y: 70 },
          { id: 'v3', label: 'CSS Grid', accent: 'rose', dims: [-0.21, 0.08, 0.91, -0.45], x: 88, y: 18 },
        ],
        similarityNote: 'angle = 8 deg (cos = 0.99)',
        equation: 'cos(u, v) = (u . v) / (||u|| * ||v||)',
      },
      beats: [
        {
          beatNumber: 1,
          headlineWhite: 'Step 1: Raw text splits',
          headlineAccent: 'into integer token IDs.',
          accent: 'cyan',
          narration: 'Neural networks cannot read strings directly, so a tokenizer converts text into integer token IDs.',
          durationMs: 4200,
          focusIds: [],
          vectorStageStep: 0,
          readout: {
            label: 'Tokenizer output:',
            value: '["Python", "GIL"] -> [11428, 39041]',
            badge: 'Step 1',
            tone: 'cyan',
          },
        },
        {
          beatNumber: 2,
          headlineWhite: 'Step 2: Tokens map to',
          headlineAccent: 'dense numeric vectors.',
          accent: 'violet',
          narration: 'An encoder projects those tokens into a high-dimensional list of numbers capturing semantic meaning.',
          durationMs: 4400,
          focusIds: [],
          vectorStageStep: 1,
          readout: {
            label: 'Embedding dimensions:',
            value: '1,536 floats per phrase',
            badge: 'Step 2',
            tone: 'violet',
          },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Step 3: Similar meanings',
          headlineAccent: 'point the same way.',
          accent: 'emerald',
          narration: 'In vector space, Python GIL and CPython Lock point in nearly the same direction while CSS Grid points away.',
          durationMs: 4500,
          focusIds: [],
          vectorStageStep: 2,
          readout: {
            label: 'Direction vs length:',
            value: 'Angle captures meaning',
            badge: 'Step 3',
            tone: 'emerald',
          },
        },
        {
          beatNumber: 4,
          headlineWhite: 'Step 4: Cosine measures',
          headlineAccent: 'angle, ignoring length.',
          accent: 'amber',
          narration: 'Dividing the dot product by both vector lengths gives 0.99 for related concepts and 0.04 for unrelated ones.',
          durationMs: 4600,
          focusIds: [],
          vectorStageStep: 3,
          readout: {
            label: 'Cosine similarity score:',
            value: 'cos(GIL, Lock) = 0.99  |  CSS = 0.04',
            badge: 'match',
            badgeTone: 'emerald',
            tone: 'amber',
          },
        },
      ],
    };
  }

  // 7. GENAI: Tokenization Algorithms (BPE) -> Vector Stage!
  if (slug === 'genai' && (titleLower.includes('tokeniz') || titleLower.includes('split numbers'))) {
    return {
      archetype: 'vector-stage',
      categoryBadge: 'GENERATIVE AI',
      vectorData: {
        rawInput: 'def compute_embeddings(x):',
        tokens: [
          { text: 'def', id: '#755', accent: 'sky' },
          { text: ' compute', id: '#12814', accent: 'cyan' },
          { text: '_embed', id: '#49102', accent: 'violet' },
          { text: 'dings', id: '#2184', accent: 'amber' },
        ],
        vectors: [
          { id: 't1', label: 'English word (1 tok)', accent: 'emerald', dims: [0.92, 0.25, 0.14], x: 82, y: 78 },
          { id: 't2', label: 'Rare ID (4 toks)', accent: 'amber', dims: [0.45, 0.62, 0.58], x: 64, y: 52 },
          { id: 't3', label: 'Unseen script (8 toks)', accent: 'rose', dims: [0.15, 0.88, 0.94], x: 86, y: 20 },
        ],
        similarityNote: '3x token fertility = 3x cost',
        equation: 'Latency & Bill ~ Total BPE Tokens',
      },
      beats: [
        {
          beatNumber: 1,
          headlineWhite: 'LLMs never read words.',
          headlineAccent: 'They read BPE subwords.',
          accent: 'cyan',
          narration: 'Byte-Pair Encoding iteratively merges the most frequent byte pairs into a fixed subword vocabulary.',
          durationMs: 4200,
          focusIds: [],
          vectorStageStep: 0,
          readout: {
            label: 'Common vocab size:',
            value: '50k - 128k subword IDs',
            badge: 'BPE',
            tone: 'cyan',
          },
        },
        {
          beatNumber: 2,
          headlineWhite: 'Common words cost 1',
          headlineAccent: 'token. Rare strings explode.',
          accent: 'amber',
          narration: 'Frequent English words map to one token, while UUIDs or rare scripts shatter into many fragments.',
          durationMs: 4400,
          focusIds: [],
          vectorStageStep: 1,
          readout: {
            label: 'Token fertility ratio:',
            value: 'English: 1.3  |  JSON IDs: 4.5',
            badge: 'cost spike',
            tone: 'amber',
          },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Every token projects',
          headlineAccent: 'into vector space.',
          accent: 'violet',
          narration: 'Each integer ID looks up its learned row in the embedding matrix before self-attention begins.',
          durationMs: 4400,
          focusIds: [],
          vectorStageStep: 2,
          readout: {
            label: 'Embedding table lookup:',
            value: 'W_embed[token_id] -> d_model',
            badge: 'O(1) row',
            tone: 'violet',
          },
        },
        {
          beatNumber: 4,
          headlineWhite: 'Strip noisy formatting',
          headlineAccent: 'to cut latency and cost.',
          accent: 'emerald',
          narration: 'Compact schemas and whitespace cleanup shrink token counts, lowering both API bills and decode latency.',
          durationMs: 4400,
          focusIds: [],
          vectorStageStep: 3,
          readout: {
            label: 'Production budget rule:',
            value: 'Measure tokens, never char count',
            badge: 'FinOps',
            tone: 'emerald',
          },
        },
      ],
    };
  }

  // 8. AGENTIC AI: Agent Core Loop & Taxonomy (Dual Compare: Workflow vs Agent!)
  if (slug === 'agentic-ai' && (titleLower.includes('agent core') || titleLower.includes('workflow'))) {
    return {
      archetype: 'dual-compare',
      categoryBadge: 'AGENTIC AI',
      panels: [
        {
          id: 'workflow',
          title: 'WORKFLOW (DAG)',
          accent: 'sky',
          leftLabels: ['Input', 'Schema', 'Rules'],
          centerLabel: 'Fixed Code',
          centerIcon: 'branch',
          rightLabels: ['Step A', 'Step B', 'Output'],
          bottomNote: 'predictable path, fixed cost',
          singleActivePath: false,
        },
        {
          id: 'agent',
          title: 'AGENT (LLM LOOP)',
          accent: 'emerald',
          leftLabels: ['Goal', 'Tools', 'Memory'],
          centerLabel: 'LLM Brain',
          centerIcon: 'brain',
          rightLabels: ['Search', 'SQL', 'Code'],
          bottomNote: 'dynamic tool loop until done',
          hasLock: true,
        },
      ],
      beats: [
        {
          beatNumber: 1,
          headlineWhite: 'Workflow vs Agent.',
          headlineAccent: 'Who controls the loop?',
          accent: 'cyan',
          narration: 'Workflows run fixed developer-written code paths, while agents let the LLM choose the next action.',
          durationMs: 4300,
          focusIds: ['workflow', 'agent'],
          panelSubtitles: {
            workflow: 'code decides every next step',
            agent: 'LLM decides which tool to call',
          },
          readout: {
            label: 'Core architecture split:',
            value: 'Deterministic DAG vs LLM Loop',
            badge: 'Taxonomy',
            tone: 'cyan',
          },
        },
        {
          beatNumber: 2,
          headlineWhite: 'Use a workflow when',
          headlineAccent: 'steps are known upfront.',
          accent: 'sky',
          narration: 'If your task follows fixed steps like extract, validate, and store, deterministic code is faster and cheaper.',
          durationMs: 4400,
          focusIds: ['workflow'],
          panelSubtitles: {
            workflow: 'low latency · 100% reproducible',
            agent: 'unneeded overhead here',
          },
          readout: {
            label: 'Workflow latency & cost:',
            value: '1-2 LLM calls  |  $0.002 / run',
            badge: 'predictable',
            tone: 'sky',
          },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Use an agent for',
          headlineAccent: 'open-ended tool discovery.',
          accent: 'emerald',
          narration: 'When each tool observation changes the plan, the agent loops through Thought, Action, and Observation.',
          durationMs: 4500,
          focusIds: ['agent'],
          panelSubtitles: {
            workflow: 'cannot adapt mid-flight',
            agent: 'Think -> Call Tool -> Observe -> Repeat',
          },
          readout: {
            label: 'Autonomous control loop:',
            value: 'while not done: act(llm(state))',
            badge: 'adaptive',
            tone: 'emerald',
          },
        },
        {
          beatNumber: 4,
          headlineWhite: 'Unbounded loops burn',
          headlineAccent: 'budgets in seconds.',
          accent: 'rose',
          narration: 'Without hard step limits and duplicate-call guards, a confused agent retries failing tools forever.',
          durationMs: 4500,
          focusIds: ['agent'],
          overlays: [{ type: 'eye', targetId: 'agent', tone: 'rose' }],
          panelSubtitles: {
            workflow: 'bounded DAG',
            agent: 'runaway loop: 42 tool calls!',
          },
          readout: {
            label: 'Mandatory safety guardrail:',
            value: 'max_steps = 8  |  cost_cap = $0.15',
            badge: 'circuit breaker',
            tone: 'rose',
          },
        },
        {
          beatNumber: 5,
          headlineWhite: 'Remember it:',
          headlineAccent: 'start simple, add autonomy last.',
          accent: 'emerald',
          narration: 'Default to deterministic workflows and upgrade to an agent loop only when paths cannot be hardcoded.',
          durationMs: 4400,
          focusIds: ['workflow', 'agent'],
          overlays: [{ type: 'check', targetId: 'workflow', tone: 'emerald' }],
          panelSubtitles: {
            workflow: 'known steps -> deterministic DAG',
            agent: 'open-ended -> bounded agent loop',
          },
          readout: {
            label: 'Senior engineering rule:',
            value: 'Simplest pattern that meets bar',
            badge: 'Principal',
            tone: 'emerald',
          },
        },
      ],
    };
  }

  // 9. MLOPS: Feature Store / Training-Serving Skew (Flow Network!)
  if (slug === 'mlops' && (titleLower.includes('feature store') || titleLower.includes('training-serving'))) {
    return {
      archetype: 'flow-network',
      categoryBadge: 'MLOPS',
      groupLeftLabel: 'DATA SOURCES',
      nodes: [
        { id: 'events', label: 'Live Events', icon: 'bolt', col: 0, row: 0, accent: 'cyan' },
        { id: 'warehouse', label: 'Data Lake', icon: 'db', col: 0, row: 2, accent: 'sky' },
        { id: 'store', label: 'Feature Store', sublabel: 'Single Spec', icon: 'layers', col: 1, row: 1, accent: 'emerald' },
        { id: 'train', label: 'Offline Train', icon: 'gpu', col: 2, row: 0, accent: 'violet' },
        { id: 'serve', label: 'Online API', icon: 'server', col: 2, row: 2, accent: 'emerald' },
      ],
      edges: [
        { id: 'e_ev', from: 'events', to: 'store' },
        { id: 'e_wh', from: 'warehouse', to: 'store' },
        { id: 'e_tr', from: 'store', to: 'train' },
        { id: 'e_sv', from: 'store', to: 'serve' },
        { id: 'e_skew', from: 'events', to: 'serve' },
      ],
      beats: [
        {
          beatNumber: 1,
          headlineWhite: 'Training and serving',
          headlineAccent: 'must compute identical features.',
          accent: 'cyan',
          narration: 'Models train on historical lake tables but serve predictions in milliseconds on live traffic.',
          durationMs: 4300,
          focusIds: ['events', 'warehouse', 'store', 'train', 'serve'],
          activeEdges: [
            { edgeId: 'e_wh', packetLabel: 'batch', tone: 'sky' },
            { edgeId: 'e_ev', packetLabel: 'stream', tone: 'cyan' },
          ],
          readout: {
            label: 'Two latency regimes:',
            value: 'Offline: Parquet  |  Online: Redis <5ms',
            badge: 'Dual Store',
            tone: 'cyan',
          },
        },
        {
          beatNumber: 2,
          headlineWhite: 'Separate code paths',
          headlineAccent: 'cause training-serving skew.',
          accent: 'rose',
          narration: 'Rewriting SQL training features in Python or Go for serving creates silent bugs that tank accuracy.',
          durationMs: 4500,
          focusIds: ['events', 'serve'],
          dangerIds: ['serve'],
          activeEdges: [{ edgeId: 'e_skew', wireTag: 'skewed logic!', tone: 'rose' }],
          overlays: [{ type: 'alert', targetId: 'serve', tone: 'rose' }],
          readout: {
            label: 'Silent production failure:',
            value: 'AUC 0.91 offline -> 0.64 online',
            badge: 'skew bug',
            tone: 'rose',
          },
        },
        {
          beatNumber: 3,
          headlineWhite: 'One feature definition',
          headlineAccent: 'feeds both stores.',
          accent: 'emerald',
          narration: 'A Feature Store runs one versioned transformation spec and materializes it to both offline and online stores.',
          durationMs: 4500,
          focusIds: ['events', 'warehouse', 'store', 'train', 'serve'],
          successIds: ['store', 'serve'],
          activeEdges: [
            { edgeId: 'e_ev', tone: 'emerald', encrypted: true },
            { edgeId: 'e_tr', packetLabel: 'PIT join', tone: 'violet' },
            { edgeId: 'e_sv', packetLabel: '<5ms hit', tone: 'emerald' },
          ],
          overlays: [{ type: 'check', targetId: 'store', tone: 'emerald' }],
          readout: {
            label: 'Point-in-time parity:',
            value: 'Zero future leakage + 0% skew',
            badge: 'guaranteed',
            tone: 'emerald',
          },
        },
      ],
    };
  }

  return null;
}

/* ============================================================================
 * Domain-Authentic Compiler for All Remaining Lessons Across All 6 Archetypes
 * ========================================================================== */

function chooseArchetype(row: LessonRow): MotionSceneSpec['archetype'] {
  const txt = `${row.title} ${row.kicker} ${row.module_name ?? ''}`.toLowerCase();
  const diagKind = row.diagram_spec_json?.kind ?? '';

  if (/(shallow|deep copy|mutab|pointer|refcount|garbage|memory|heap|variable|binding|__slots__|aliasing|closure|scope)/.test(txt)) {
    return 'memory-pointers';
  }
  if (/(token|embedding|cosine|vector|attention|positional|rope|alibi|quantiz|lora|peft|pca|dimensionality|dot product|hnsw)/.test(txt)) {
    return 'vector-stage';
  }
  if (/(async|event loop|gil|thread|process|latency|trace|profil|sql|window function|query plan|explain|prefill|decode|kv cache|batching|canary|rollout|blue-green|airflow|dag|ci\/cd|orchestrat|schedule|streaming|spark)/.test(txt) || diagKind === 'trace-capture') {
    return 'pipeline-timeline';
  }
  if (/(distribution|normal|binomial|poisson|bayes|hypothesis|p-value|power|bonferroni|ab test|a\/b|cuped|causal|did|regression|ols|time series|arima|bias|variance|loss|gradient|optimizer|adam|regulariz|lasso|ridge|dropout|svm|roc|auc|calibration|drift|psi|ks-test|activation|relu|sigmoid|vanishing|exploding)/.test(txt) || diagKind === 'metric-chart') {
    return 'signal-curve';
  }
  if (/( vs |versus|compare|trade-off|tradeoff|bagging|boosting|on-policy|off-policy|encoder|decoder|rag vs|dense vs|filter vs|eafp|lbyl|classmethod|staticmethod|online vs|offline)/.test(txt)) {
    return 'dual-compare';
  }
  return 'flow-network';
}

function domainPrimaryAccent(slug: string): MotionAccent {
  if (slug === 'python') return 'sky';
  if (slug === 'data-science') return 'violet';
  if (slug === 'ml') return 'emerald';
  if (slug === 'ai') return 'rose';
  if (slug === 'genai') return 'cyan';
  if (slug === 'agentic-ai') return 'amber';
  return 'emerald';
}

function domainBadge(slug: string): string {
  const map: Record<string, string> = {
    python: 'PYTHON',
    'data-science': 'DATA SCIENCE',
    ml: 'MACHINE LEARNING',
    ai: 'ARTIFICIAL INTELLIGENCE',
    genai: 'GENERATIVE AI',
    'agentic-ai': 'AGENTIC AI',
    mlops: 'MLOPS',
  };
  return map[slug] ?? slug.toUpperCase();
}

function compileMotionScene(row: LessonRow): MotionSceneSpec {
  const flagship = getFlagshipMotionScene(row);
  if (flagship) return flagship;

  const archetype = chooseArchetype(row);
  const accent = domainPrimaryAccent(row.domain_slug);
  const badge = clean(row.kicker || domainBadge(row.domain_slug), 22).toUpperCase();
  const h1 = splitHeadline(row.title);
  const t1 = firstSentence(row.fact_summary, 108);
  const t2 = firstSentence(row.how_to_read || row.key_takeaways?.[0] || row.fact_summary, 108);
  const trap = firstSentence(row.production_trap, 108);
  const action = firstSentence(row.action_step || row.key_takeaways?.[1] || row.fact_summary, 108);
  const kw1 = clean(row.key_takeaways?.[0] || row.title, 28);
  const kw2 = clean(row.key_takeaways?.[1] || row.action_step || row.title, 28);
  const trapShort = clean(row.production_trap, 28);

  if (archetype === 'dual-compare') {
    const vsParts = row.title.split(/\s+vs\.?\s+|\s+versus\s+/i);
    const leftTitle = shortLabel(vsParts[0] || 'Approach A', 13);
    const rightTitle = shortLabel(vsParts[1] || 'Approach B', 13);
    return {
      archetype: 'dual-compare',
      categoryBadge: badge,
      panels: [
        {
          id: 'p_top',
          title: leftTitle,
          accent: 'amber',
          leftLabels: ['Input 1', 'Input 2', 'Input 3'],
          centerLabel: shortLabel(leftTitle, 11),
          centerIcon: 'layers',
          rightLabels: ['Path A', 'Path B', 'Result'],
          bottomNote: clean(kw1, 34),
          singleActivePath: true,
        },
        {
          id: 'p_bot',
          title: rightTitle,
          accent: 'emerald',
          leftLabels: ['Input 1', 'Input 2', 'Input 3'],
          centerLabel: shortLabel(rightTitle, 11),
          centerIcon: 'bolt',
          rightLabels: ['Fast A', 'Fast B', 'Safe'],
          bottomNote: clean(kw2, 34),
          hasLock: true,
        },
      ],
      beats: [
        {
          beatNumber: 1,
          headlineWhite: h1.white,
          headlineAccent: h1.accent,
          accent,
          narration: t1,
          durationMs: 4200,
          focusIds: ['p_top', 'p_bot'],
          readout: { label: 'Core distinction:', value: kw1, badge: 'Compare', tone: accent },
        },
        {
          beatNumber: 2,
          headlineWhite: `How ${leftTitle}`,
          headlineAccent: 'behaves under load.',
          accent: 'amber',
          narration: t2,
          durationMs: 4300,
          focusIds: ['p_top'],
          panelSubtitles: { p_top: clean(t2, 36), p_bot: 'waiting' },
          readout: { label: `${leftTitle} signal:`, value: kw1, badge: 'Option A', tone: 'amber' },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Where naive choices',
          headlineAccent: 'break in production.',
          accent: 'rose',
          narration: trap,
          durationMs: 4400,
          focusIds: ['p_top'],
          overlays: [{ type: 'alert', targetId: 'p_top', tone: 'rose' }],
          panelSubtitles: { p_top: clean(trapShort, 36), p_bot: 'avoids this trap' },
          readout: { label: 'Production trap:', value: trapShort, badge: 'Risk', tone: 'rose' },
        },
        {
          beatNumber: 4,
          headlineWhite: `When ${rightTitle}`,
          headlineAccent: 'wins the trade-off.',
          accent: 'emerald',
          narration: action,
          durationMs: 4400,
          focusIds: ['p_bot'],
          overlays: [{ type: 'check', targetId: 'p_bot', tone: 'emerald' }],
          panelSubtitles: { p_top: 'baseline', p_bot: clean(kw2, 36) },
          readout: { label: 'Engineering rule:', value: kw2, badge: 'Verified', tone: 'emerald' },
        },
      ],
    };
  }

  if (archetype === 'memory-pointers') {
    return {
      archetype: 'memory-pointers',
      categoryBadge: badge,
      groupLeftLabel: 'REFERENCES',
      groupRightLabel: 'HEAP STATE',
      memorySlots: [
        { id: 's1', side: 'stack', label: 'ref_a', value: 'ptr -> 0x4a10', accent: 'sky' },
        { id: 's2', side: 'stack', label: 'ref_b', value: 'ptr -> 0x4a10', accent: 'amber' },
        { id: 'h1', side: 'heap', label: shortLabel(row.title, 10), address: '0x4a10', value: 'state: clean', accent: 'cyan' },
        { id: 'h2', side: 'heap', label: 'isolated', address: '0x8b22', value: 'state: safe', accent: 'emerald' },
      ],
      beats: [
        {
          beatNumber: 1,
          headlineWhite: h1.white,
          headlineAccent: h1.accent,
          accent: 'sky',
          narration: t1,
          durationMs: 4200,
          focusIds: ['s1', 'h1'],
          memoryLinks: [{ from: 's1', to: 'h1', tone: 'sky', label: 'owns' }],
          readout: { label: 'Memory layout:', value: kw1, badge: 'Heap', tone: 'sky' },
        },
        {
          beatNumber: 2,
          headlineWhite: 'How references',
          headlineAccent: 'track the object.',
          accent: 'cyan',
          narration: t2,
          durationMs: 4300,
          focusIds: ['s1', 's2', 'h1'],
          memoryLinks: [
            { from: 's1', to: 'h1', tone: 'sky' },
            { from: 's2', to: 'h1', tone: 'amber', label: 'shared' },
          ],
          readout: { label: 'Runtime behavior:', value: kw2, badge: 'Pointer', tone: 'cyan' },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Shared state triggers',
          headlineAccent: 'silent corruption.',
          accent: 'rose',
          narration: trap,
          durationMs: 4400,
          focusIds: ['s1', 's2', 'h1'],
          dangerIds: ['s2', 'h1'],
          memoryLinks: [
            { from: 's1', to: 'h1', tone: 'rose' },
            { from: 's2', to: 'h1', tone: 'rose', label: 'leaked!' },
          ],
          memoryValues: { h1: 'mutated / leak' },
          overlays: [{ type: 'alert', targetId: 'h1', tone: 'rose' }],
          readout: { label: 'Failure mode:', value: trapShort, badge: 'Trap', tone: 'rose' },
        },
        {
          beatNumber: 4,
          headlineWhite: 'Isolate ownership',
          headlineAccent: 'to prevent leaks.',
          accent: 'emerald',
          narration: action,
          durationMs: 4400,
          focusIds: ['s1', 's2', 'h1', 'h2'],
          successIds: ['s2', 'h2'],
          memoryLinks: [
            { from: 's1', to: 'h1', tone: 'sky' },
            { from: 's2', to: 'h2', tone: 'emerald', label: 'clean' },
          ],
          memoryValues: { s2: 'ptr -> 0x8b22', h1: 'state: clean', h2: 'state: isolated' },
          overlays: [{ type: 'check', targetId: 'h2', tone: 'emerald' }],
          readout: { label: 'Safe pattern:', value: kw2, badge: 'Safe', tone: 'emerald' },
        },
      ],
    };
  }

  if (archetype === 'signal-curve') {
    const isBell = /(normal|bayes|hypothesis|p-value|distribution|drift|psi|ks-test|a\/b|cuped)/.test(row.title.toLowerCase());
    const curve1: [number, number][] = isBell
      ? [[6, 8], [20, 26], [35, 68], [50, 88], [65, 68], [80, 26], [94, 8]]
      : [[6, 84], [24, 58], [44, 34], [64, 22], [82, 16], [94, 12]];
    const curve2: [number, number][] = isBell
      ? [[6, 5], [22, 12], [42, 30], [62, 74], [76, 82], [88, 42], [96, 12]]
      : [[6, 88], [24, 64], [44, 38], [64, 46], [82, 68], [94, 82]];

    return {
      archetype: 'signal-curve',
      categoryBadge: badge,
      xAxisLabel: isBell ? 'Observed Metric Value' : 'Capacity / Step',
      yAxisLabel: isBell ? 'Density' : 'Loss / Score',
      curves: [
        { id: 'c_base', label: isBell ? 'Baseline' : 'Train Signal', accent: 'cyan', points: curve1, fillUnder: isBell },
        { id: 'c_alt', label: isBell ? 'Shifted / Tail' : 'Eval Signal', accent: 'rose', points: curve2, dashed: isBell },
      ],
      beats: [
        {
          beatNumber: 1,
          headlineWhite: h1.white,
          headlineAccent: h1.accent,
          accent: 'cyan',
          narration: t1,
          durationMs: 4200,
          focusIds: ['c_base'],
          curveMarkerX: 50,
          curveCallout: shortLabel(row.kicker, 18),
          readout: { label: 'Core signal:', value: kw1, badge: 'Baseline', tone: 'cyan' },
        },
        {
          beatNumber: 2,
          headlineWhite: 'Read the shape',
          headlineAccent: 'before deciding.',
          accent: 'violet',
          narration: t2,
          durationMs: 4300,
          focusIds: ['c_base', 'c_alt'],
          curveMarkerX: 62,
          curveHighlightRange: [48, 72],
          curveCallout: 'Decision boundary',
          readout: { label: 'How to read it:', value: kw2, badge: 'Signal', tone: 'violet' },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Ignoring tail risk',
          headlineAccent: 'breaks the conclusion.',
          accent: 'rose',
          narration: trap,
          durationMs: 4400,
          focusIds: ['c_alt'],
          curveMarkerX: 84,
          curveHighlightRange: [74, 95],
          curveCallout: 'Failure region',
          readout: { label: 'Watch this trap:', value: trapShort, badge: 'Trap', tone: 'rose' },
        },
        {
          beatNumber: 4,
          headlineWhite: 'Calibrate thresholds',
          headlineAccent: 'for production safety.',
          accent: 'emerald',
          narration: action,
          durationMs: 4400,
          focusIds: ['c_base', 'c_alt'],
          curveMarkerX: 52,
          curveHighlightRange: [42, 60],
          curveCallout: 'Validated zone',
          readout: { label: 'Action rule:', value: kw2, badge: 'Validated', tone: 'emerald' },
        },
      ],
    };
  }

  if (archetype === 'pipeline-timeline') {
    return {
      archetype: 'pipeline-timeline',
      categoryBadge: badge,
      tracks: [
        {
          id: 'tr_main',
          label: 'Primary',
          segments: [
            { id: 'seg_1', label: 'Start', startPct: 4, endPct: 26, accent: 'cyan' },
            { id: 'seg_blk', label: 'Blocked Stall', startPct: 28, endPct: 76, accent: 'rose', blocked: true },
            { id: 'seg_end', label: 'Done', startPct: 78, endPct: 96, accent: 'amber' },
          ],
        },
        {
          id: 'tr_wait',
          label: 'Concurrent',
          segments: [
            { id: 'seg_w1', label: 'Queued', startPct: 28, endPct: 76, accent: 'rose', blocked: true },
            { id: 'seg_w2', label: 'Runs', startPct: 78, endPct: 96, accent: 'sky' },
          ],
        },
        {
          id: 'tr_fix',
          label: 'Optimized',
          segments: [
            { id: 'seg_f1', label: 'Fast Path', startPct: 4, endPct: 24, accent: 'emerald' },
            { id: 'seg_f2', label: 'Parallel', startPct: 26, endPct: 52, accent: 'emerald' },
            { id: 'seg_f3', label: 'Complete', startPct: 54, endPct: 74, accent: 'cyan' },
          ],
        },
      ],
      beats: [
        {
          beatNumber: 1,
          headlineWhite: h1.white,
          headlineAccent: h1.accent,
          accent: 'cyan',
          narration: t1,
          durationMs: 4200,
          focusIds: ['tr_main', 'tr_wait'],
          timelinePlayheadPct: 22,
          readout: { label: 'Execution timeline:', value: kw1, badge: 'Runtime', tone: 'cyan' },
        },
        {
          beatNumber: 2,
          headlineWhite: 'Spot where the',
          headlineAccent: 'bottleneck stalls work.',
          accent: 'rose',
          narration: trap,
          durationMs: 4400,
          focusIds: ['tr_main', 'tr_wait'],
          timelinePlayheadPct: 54,
          readout: { label: 'Bottleneck detected:', value: trapShort, badge: 'Stalled', tone: 'rose' },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Read the active',
          headlineAccent: 'span and queue delay.',
          accent: 'amber',
          narration: t2,
          durationMs: 4300,
          focusIds: ['tr_main', 'tr_fix'],
          timelinePlayheadPct: 68,
          readout: { label: 'Key diagnostic:', value: kw2, badge: 'Trace', tone: 'amber' },
        },
        {
          beatNumber: 4,
          headlineWhite: 'Unblock the lane',
          headlineAccent: 'for predictable speed.',
          accent: 'emerald',
          narration: action,
          durationMs: 4400,
          focusIds: ['tr_fix'],
          timelinePlayheadPct: 74,
          readout: { label: 'Production fix:', value: kw2, badge: 'Fast Path', tone: 'emerald' },
        },
      ],
    };
  }

  if (archetype === 'vector-stage') {
    const words = row.title.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 3);
    return {
      archetype: 'vector-stage',
      categoryBadge: badge,
      vectorData: {
        rawInput: clean(row.title, 30),
        tokens: [
          { text: words[0] || 'Input', id: '#1042', accent: 'cyan' },
          { text: words[1] || 'Layer', id: '#4821', accent: 'violet' },
          { text: words[2] || 'Score', id: '#9103', accent: 'emerald' },
        ],
        vectors: [
          { id: 'v1', label: shortLabel(words[0] || 'Anchor', 14), accent: 'cyan', dims: [0.86, 0.71, -0.15, 0.58], x: 76, y: 78 },
          { id: 'v2', label: shortLabel(words[1] || 'Match', 14), accent: 'emerald', dims: [0.82, 0.68, -0.12, 0.61], x: 84, y: 68 },
          { id: 'v3', label: 'Distractor', accent: 'rose', dims: [-0.24, 0.12, 0.89, -0.41], x: 86, y: 20 },
        ],
        similarityNote: 'high alignment -> top rank',
        equation: clean(row.diagram_spec_json?.equation || 'score = sim(query_vec, key_vec)', 36),
      },
      beats: [
        {
          beatNumber: 1,
          headlineWhite: h1.white,
          headlineAccent: h1.accent,
          accent: 'cyan',
          narration: t1,
          durationMs: 4200,
          focusIds: [],
          vectorStageStep: 0,
          readout: { label: 'Input representation:', value: kw1, badge: 'Step 1', tone: 'cyan' },
        },
        {
          beatNumber: 2,
          headlineWhite: 'Projected into',
          headlineAccent: 'numeric coordinates.',
          accent: 'violet',
          narration: t2,
          durationMs: 4300,
          focusIds: [],
          vectorStageStep: 1,
          readout: { label: 'Learned geometry:', value: kw2, badge: 'Step 2', tone: 'violet' },
        },
        {
          beatNumber: 3,
          headlineWhite: 'Watch out for',
          headlineAccent: 'mismatch or collapse.',
          accent: 'rose',
          narration: trap,
          durationMs: 4400,
          focusIds: [],
          vectorStageStep: 2,
          readout: { label: 'Production trap:', value: trapShort, badge: 'Trap', tone: 'rose' },
        },
        {
          beatNumber: 4,
          headlineWhite: 'Normalize and verify',
          headlineAccent: 'at serving time.',
          accent: 'emerald',
          narration: action,
          durationMs: 4400,
          focusIds: [],
          vectorStageStep: 3,
          readout: { label: 'Safe rule:', value: kw2, badge: 'Verified', tone: 'emerald' },
        },
      ],
    };
  }

  // Default: Flow Network (Curious Stack flagship!)
  return {
    archetype: 'flow-network',
    categoryBadge: badge,
    groupLeftLabel: 'INPUT LAYER',
    nodes: [
      { id: 'in_a', label: 'Request', icon: 'code', col: 0, row: 0, accent: 'sky' },
      { id: 'in_b', label: 'Context', icon: 'db', col: 0, row: 1, accent: 'cyan' },
      { id: 'in_c', label: 'Edge Case', icon: 'bolt', col: 0, row: 2, accent: 'amber' },
      { id: 'hub', label: shortLabel(row.title, 13), sublabel: shortLabel(row.kicker, 14), icon: 'cpu', col: 1, row: 1, accent },
      { id: 'out_ok', label: 'Verified Out', icon: 'shield', col: 2, row: 0, accent: 'emerald' },
      { id: 'out_bad', label: 'Failure Path', icon: 'server', col: 2, row: 2, accent: 'rose' },
    ],
    edges: [
      { id: 'e1', from: 'in_a', to: 'hub' },
      { id: 'e2', from: 'in_b', to: 'hub' },
      { id: 'e3', from: 'hub', to: 'out_ok' },
      { id: 'e4', from: 'in_c', to: 'out_bad' },
    ],
    beats: [
      {
        beatNumber: 1,
        headlineWhite: h1.white,
        headlineAccent: h1.accent,
        accent,
        narration: t1,
        durationMs: 4200,
        focusIds: ['in_a', 'in_b', 'hub'],
        activeEdges: [
          { edgeId: 'e1', packetLabel: 'input', tone: 'sky' },
          { edgeId: 'e2', tone: 'cyan' },
        ],
        readout: { label: 'Core concept:', value: kw1, badge: 'Step 1', tone: accent },
      },
      {
        beatNumber: 2,
        headlineWhite: 'Trace how the',
        headlineAccent: 'mechanism processes data.',
        accent: 'cyan',
        narration: t2,
        durationMs: 4300,
        focusIds: ['hub', 'out_ok'],
        activeEdges: [
          { edgeId: 'e1', tone: 'cyan' },
          { edgeId: 'e3', packetLabel: 'output', tone: 'emerald' },
        ],
        readout: { label: 'Active mechanism:', value: kw2, badge: 'Flow', tone: 'cyan' },
      },
      {
        beatNumber: 3,
        headlineWhite: 'Edge cases bypass',
        headlineAccent: 'unguarded paths.',
        accent: 'rose',
        narration: trap,
        durationMs: 4400,
        focusIds: ['in_c', 'out_bad'],
        dangerIds: ['in_c', 'out_bad'],
        activeEdges: [{ edgeId: 'e4', wireTag: 'unguarded path', tone: 'rose' }],
        overlays: [{ type: 'eye', targetId: 'out_bad', tone: 'rose' }],
        readout: { label: 'What breaks at scale:', value: trapShort, badge: 'Trap', tone: 'rose' },
      },
      {
        beatNumber: 4,
        headlineWhite: 'Lock down the rule',
        headlineAccent: 'before shipping.',
        accent: 'emerald',
        narration: action,
        durationMs: 4400,
        focusIds: ['in_a', 'in_b', 'hub', 'out_ok'],
        successIds: ['hub', 'out_ok'],
        activeEdges: [
          { edgeId: 'e1', tone: 'emerald', encrypted: true },
          { edgeId: 'e3', packetLabel: 'guarded', tone: 'emerald' },
        ],
        overlays: [{ type: 'check', targetId: 'out_ok', tone: 'emerald' }],
        readout: { label: 'Production rule:', value: kw2, badge: 'Safe', tone: 'emerald' },
      },
    ],
  };
}

async function main() {
  const env = loadApiEnv();
  const supabaseUrl = env.SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in apps/api/.env');
  }

  // Fetch all 335 lessons
  const res = await fetch(`${supabaseUrl}/rest/v1/lessons?select=*&order=domain_slug.asc,sort_order.asc`, {
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      Range: '0-999',
    },
  });
  if (!res.ok) throw new Error(`Fetch lessons failed: ${res.status} ${await res.text()}`);
  const rows = (await res.json()) as LessonRow[];
  console.log(`Loaded ${rows.length} lessons from Supabase.`);

  const counts: Record<string, number> = {};
  let validCount = 0;
  let updatedCount = 0;
  const concurrency = 12;

  for (let i = 0; i < rows.length; i += concurrency) {
    const chunk = rows.slice(i, i + concurrency);
    await Promise.all(
      chunk.map(async (row) => {
        const scene = compileMotionScene(row);
        const parsed = MotionSceneSpecSchema.parse(scene);
        validCount++;
        counts[parsed.archetype] = (counts[parsed.archetype] ?? 0) + 1;

        const patchRes = await fetch(
          `${supabaseUrl}/rest/v1/lessons?id=eq.${encodeURIComponent(row.id)}`,
          {
            method: 'PATCH',
            headers: {
              apikey: serviceKey,
              Authorization: `Bearer ${serviceKey}`,
              'Content-Type': 'application/json',
              Prefer: 'return=minimal',
            },
            body: JSON.stringify({ motion_scene_json: parsed }),
          }
        );
        if (!patchRes.ok) {
          throw new Error(`Patch failed for ${row.id}: ${patchRes.status} ${await patchRes.text()}`);
        }
        updatedCount++;
      })
    );
  }

  console.log(`Validated ${validCount}/${rows.length} and updated ${updatedCount} lessons in Supabase!`);
  console.log('Archetype distribution:', counts);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
