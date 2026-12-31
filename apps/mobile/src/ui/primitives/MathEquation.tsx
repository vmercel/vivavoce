import React from 'react';
import { Platform, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Lightweight native textbook math typesetting renderer for React Native.
 *
 * Supports:
 * - Stacked fractions: `\frac{a}{b}`
 * - Big operators with stacked limits: `\sum_{i=1}^{n}`, `\prod_{t=1}^{T}`
 * - Square roots: `\sqrt{d_k}`
 * - Subscripts & superscripts: `w_i`, `x_{t-1}`, `x^2`, `e^{-z}`, `K^T`
 * - Accents & bold vectors: `\hat{y}`, `\bar{x}`, `\mathbf{W}`, `\text{softmax}`
 * - Greek & math symbols: `\sigma`, `\theta`, `\alpha`, `\beta`, `\gamma`, `\lambda`,
 *   `\mu`, `\eta`, `\epsilon`, `\pi`, `\nabla`, `\partial`, `\cdot`, `\times`, `\le`, `\ge`, `\approx`, `\to`, `\pm`, `\infty`, `\odot`
 */

export interface MathEquationProps {
  expression: string;
  size?: number;
  color?: string;
  accentColor?: string;
  align?: 'left' | 'center';
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

const MATH_SERIF = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'Georgia',
});

const SYMBOL_MAP: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  Delta: 'Δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  Theta: 'Θ',
  lambda: 'λ',
  Lambda: 'Λ',
  mu: 'μ',
  nu: 'ν',
  pi: 'π',
  Pi: 'Π',
  rho: 'ρ',
  sigma: 'σ',
  Sigma: 'Σ',
  tau: 'τ',
  phi: 'φ',
  Phi: 'Φ',
  omega: 'ω',
  Omega: 'Ω',
  nabla: '∇',
  partial: '∂',
  infty: '∞',
  cdot: '·',
  times: '×',
  div: '÷',
  pm: '±',
  mp: '∓',
  le: '≤',
  leq: '≤',
  ge: '≥',
  geq: '≥',
  neq: '≠',
  ne: '≠',
  approx: '≈',
  equiv: '≡',
  to: '→',
  rightarrow: '→',
  leftarrow: '←',
  Rightarrow: '⇒',
  in: '∈',
  notin: '∉',
  subset: '⊂',
  cup: '∪',
  cap: '∩',
  odot: '⊙',
  oplus: '⊕',
  otimes: '⊗',
  top: '⊤',
  mid: '|',
  Vert: '‖',
  lfloor: '⌊',
  rfloor: '⌋',
  lceil: '⌈',
  rceil: '⌉',
  ldots: '…',
  dots: '…',
  quad: '  ',
};

const UPRIGHT_FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'log',
  'ln',
  'exp',
  'max',
  'min',
  'arg',
  'argmax',
  'argmin',
  'softmax',
  'sigmoid',
  'ReLU',
  'GELU',
  'tanh',
  'MSE',
  'MAE',
  'KL',
  'Var',
  'Cov',
  'Bias',
  'Gini',
  'Attention',
  'Output',
]);

type MathNode =
  | { kind: 'frac'; num: MathNode[]; den: MathNode[] }
  | { kind: 'bigop'; op: string; sub?: MathNode[]; sup?: MathNode[] }
  | { kind: 'sqrt'; body: MathNode[] }
  | { kind: 'script'; base: MathNode; sub?: MathNode[]; sup?: MathNode[] }
  | { kind: 'text'; value: string; variant: 'var' | 'upright' | 'bold' | 'op' };

function readBracedGroup(src: string, startIdx: number): { content: string; nextIdx: number } {
  let i = startIdx;
  while (i < src.length && src[i] === ' ') i++;
  if (src[i] !== '{') {
    if (src[i] === '\\') {
      let j = i + 1;
      while (j < src.length && /[A-Za-z]/.test(src[j]!)) j++;
      return { content: src.slice(i, j), nextIdx: j };
    }
    return { content: src[i] ?? '', nextIdx: Math.min(src.length, i + 1) };
  }
  let depth = 0;
  let j = i;
  for (; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') {
      depth--;
      if (depth === 0) {
        return { content: src.slice(i + 1, j), nextIdx: j + 1 };
      }
    }
  }
  return { content: src.slice(i + 1), nextIdx: src.length };
}

/**
 * Light normalization so legacy plain-text math (e.g., `W * x + b`, `<=`, `->`)
 * also renders with crisp textbook glyphs without breaking LaTeX commands.
 */
function preprocessExpression(raw: string): string {
  return raw
    .replace(/\\left([(\[|{⌊⌈])/g, '$1')
    .replace(/\\right([)\]}|⌋⌉])/g, '$1')
    .replace(/\\,/g, ' ')
    .replace(/<=/g, ' \\le ')
    .replace(/>=/g, ' \\ge ')
    .replace(/!=/g, ' \\neq ')
    .replace(/->/g, ' \\to ')
    .replace(/ \* /g, ' \\cdot ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseMath(src: string): MathNode[] {
  const nodes: MathNode[] = [];
  let i = 0;

  const parseAtom = (): MathNode | null => {
    if (i >= src.length) return null;

    if (src[i] === ' ') {
      i++;
      return { kind: 'text', value: ' ', variant: 'op' };
    }

    if (src[i] === '{') {
      const grp = readBracedGroup(src, i);
      i = grp.nextIdx;
      const inner = parseMath(grp.content);
      if (inner.length === 1) return inner[0]!;
      return {
        kind: 'text',
        value: grp.content,
        variant: 'upright',
      };
    }

    if (src[i] === '\\') {
      let j = i + 1;
      while (j < src.length && /[A-Za-z]/.test(src[j]!)) j++;
      const cmd = src.slice(i + 1, j);
      i = j;

      if (cmd === 'frac') {
        const numGrp = readBracedGroup(src, i);
        i = numGrp.nextIdx;
        const denGrp = readBracedGroup(src, i);
        i = denGrp.nextIdx;
        return {
          kind: 'frac',
          num: parseMath(numGrp.content),
          den: parseMath(denGrp.content),
        };
      }

      if (cmd === 'sqrt') {
        const bodyGrp = readBracedGroup(src, i);
        i = bodyGrp.nextIdx;
        return { kind: 'sqrt', body: parseMath(bodyGrp.content) };
      }

      if (cmd === 'sum' || cmd === 'prod') {
        const op = cmd === 'sum' ? '∑' : '∏';
        let sub: MathNode[] | undefined;
        let sup: MathNode[] | undefined;
        for (let pass = 0; pass < 2; pass++) {
          while (i < src.length && src[i] === ' ') i++;
          if (src[i] === '_') {
            i++;
            const g = readBracedGroup(src, i);
            i = g.nextIdx;
            sub = parseMath(g.content);
          } else if (src[i] === '^') {
            i++;
            const g = readBracedGroup(src, i);
            i = g.nextIdx;
            sup = parseMath(g.content);
          }
        }
        return { kind: 'bigop', op, sub, sup };
      }

      if (cmd === 'hat') {
        const g = readBracedGroup(src, i);
        i = g.nextIdx;
        const ch = g.content.trim();
        const accented =
          ch === 'y'
            ? 'ŷ'
            : ch === 'p'
              ? 'p̂'
              : ch === 'x'
                ? 'x̂'
                : `${ch}\u0302`;
        return { kind: 'text', value: accented, variant: 'var' };
      }

      if (cmd === 'bar') {
        const g = readBracedGroup(src, i);
        i = g.nextIdx;
        return { kind: 'text', value: `${g.content.trim()}\u0304`, variant: 'var' };
      }

      if (cmd === 'vec') {
        const g = readBracedGroup(src, i);
        i = g.nextIdx;
        return { kind: 'text', value: g.content.trim(), variant: 'bold' };
      }

      if (cmd === 'mathbf' || cmd === 'boldsymbol') {
        const g = readBracedGroup(src, i);
        i = g.nextIdx;
        return { kind: 'text', value: g.content, variant: 'bold' };
      }

      if (cmd === 'mathbb') {
        const g = readBracedGroup(src, i);
        i = g.nextIdx;
        const ch = g.content.trim();
        const bb = ch === 'E' ? '𝔼' : ch === 'R' ? 'ℝ' : ch === 'P' ? 'ℙ' : ch;
        return { kind: 'text', value: bb, variant: 'bold' };
      }

      if (cmd === 'text' || cmd === 'mathrm' || cmd === 'operatorname') {
        const g = readBracedGroup(src, i);
        i = g.nextIdx;
        return { kind: 'text', value: g.content, variant: 'upright' };
      }

      if (cmd in SYMBOL_MAP) {
        const sym = SYMBOL_MAP[cmd]!;
        const isOp = '·×÷±∓≤≥≠≈≡→←⇒∈∉⊂∪∩⊙⊕⊗|'.includes(sym);
        return { kind: 'text', value: sym, variant: isOp ? 'op' : 'upright' };
      }

      if (UPRIGHT_FUNCTIONS.has(cmd)) {
        return { kind: 'text', value: cmd, variant: 'upright' };
      }

      if (!cmd && i < src.length) {
        const ch = src[i++]!;
        return { kind: 'text', value: ch, variant: 'op' };
      }

      return { kind: 'text', value: cmd, variant: 'upright' };
    }

    // Read multi-letter words (e.g., ReLU, softmax, Bias) vs single math variable (e.g., x, w, b)
    if (/[A-Za-z]/.test(src[i]!)) {
      let j = i + 1;
      while (j < src.length && /[A-Za-z]/.test(src[j]!)) j++;
      const word = src.slice(i, j);
      i = j;
      if (word.length === 1) {
        return { kind: 'text', value: word, variant: 'var' };
      }
      if (UPRIGHT_FUNCTIONS.has(word) || word.length >= 2) {
        return { kind: 'text', value: word, variant: 'upright' };
      }
    }

    // Numbers
    if (/[0-9]/.test(src[i]!)) {
      let j = i + 1;
      while (j < src.length && /[0-9.]/.test(src[j]!)) j++;
      const num = src.slice(i, j);
      i = j;
      return { kind: 'text', value: num, variant: 'upright' };
    }

    // Single operator or punctuation
    const ch = src[i++]!;
    const isHyphenInWord =
      ch === '-' &&
      i >= 2 &&
      /[A-Za-z]/.test(src[i - 2]!) &&
      i < src.length &&
      /[A-Za-z]/.test(src[i]!);
    const isBinaryOp = !isHyphenInWord && '=+-<>|'.includes(ch);
    return {
      kind: 'text',
      value: ch === '-' && !isHyphenInWord ? '−' : ch,
      variant: isBinaryOp ? 'op' : 'upright',
    };
  };

  while (i < src.length) {
    const atom = parseAtom();
    if (!atom) break;

    // Attach trailing _sub and/or ^sup to this atom (preserve snake_case identifiers like to_thread)
    const isSnakeCaseUnderscore =
      src[i] === '_' &&
      atom.kind === 'text' &&
      atom.value.length >= 2 &&
      /^[A-Za-z]{2}/.test(src.slice(i + 1));

    if (atom.kind !== 'bigop' && !isSnakeCaseUnderscore && (src[i] === '_' || src[i] === '^')) {
      let sub: MathNode[] | undefined;
      let sup: MathNode[] | undefined;
      for (let pass = 0; pass < 2; pass++) {
        if (src[i] === '_') {
          const snakeCheck =
            atom.kind === 'text' &&
            atom.value.length >= 2 &&
            /^[A-Za-z]{2}/.test(src.slice(i + 1));
          if (snakeCheck) break;
          i++;
          const g = readBracedGroup(src, i);
          i = g.nextIdx;
          sub = parseMath(g.content);
        } else if (src[i] === '^') {
          i++;
          const g = readBracedGroup(src, i);
          i = g.nextIdx;
          sup = parseMath(g.content);
        }
      }
      nodes.push({ kind: 'script', base: atom, sub, sup });
    } else {
      nodes.push(atom);
    }
  }

  return nodes;
}

function renderNodes(
  nodes: MathNode[],
  size: number,
  color: string,
  accentColor: string,
  keyPrefix: string,
  textStyle?: StyleProp<TextStyle>
): React.ReactNode[] {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}_${idx}`;

    if (node.kind === 'text') {
      const isOp = node.variant === 'op';
      const isVar = node.variant === 'var';
      const isBold = node.variant === 'bold';
      const needsPad = isOp && node.value !== ' ' && '=+−·×÷≤≥≠≈→←⇒|'.includes(node.value);
      return (
        <Text
          key={key}
          style={[
            styles.baseText,
            {
              fontSize: size,
              lineHeight: Math.round(size * 1.3),
              color: isBold ? accentColor : color,
              fontStyle: isVar ? 'italic' : 'normal',
              fontWeight: isBold ? '700' : '500',
              paddingHorizontal: needsPad ? 2.5 : 0,
            },
            textStyle,
          ]}
        >
          {node.value}
        </Text>
      );
    }

    if (node.kind === 'frac') {
      const fracSize = Math.max(10.5, Math.round(size * 0.82));
      return (
        <View key={key} style={styles.fracCol}>
          <View style={styles.fracRow}>
            {renderNodes(node.num, fracSize, color, accentColor, `${key}_n`, textStyle)}
          </View>
          <View style={[styles.fracBar, { backgroundColor: color }]} />
          <View style={styles.fracRow}>
            {renderNodes(node.den, fracSize, color, accentColor, `${key}_d`, textStyle)}
          </View>
        </View>
      );
    }

    if (node.kind === 'bigop') {
      const limitSize = Math.max(9, Math.round(size * 0.58));
      return (
        <View key={key} style={styles.bigOpCol}>
          {node.sup ? (
            <View style={styles.bigOpLimitRow}>
              {renderNodes(node.sup, limitSize, color, accentColor, `${key}_sup`, textStyle)}
            </View>
          ) : null}
          <Text
            style={[
              styles.baseText,
              {
                fontSize: Math.round(size * 1.48),
                lineHeight: Math.round(size * 1.38),
                color: accentColor,
                fontWeight: '400',
              },
            ]}
          >
            {node.op}
          </Text>
          {node.sub ? (
            <View style={styles.bigOpLimitRow}>
              {renderNodes(node.sub, limitSize, color, accentColor, `${key}_sub`, textStyle)}
            </View>
          ) : null}
        </View>
      );
    }

    if (node.kind === 'sqrt') {
      return (
        <View key={key} style={styles.sqrtRow}>
          <Text
            style={[
              styles.baseText,
              {
                fontSize: Math.round(size * 1.1),
                lineHeight: Math.round(size * 1.25),
                color,
              },
            ]}
          >
            √
          </Text>
          <View style={[styles.sqrtVinculum, { borderTopColor: color }]}>
            {renderNodes(node.body, Math.max(10.5, size * 0.94), color, accentColor, `${key}_r`, textStyle)}
          </View>
        </View>
      );
    }

    if (node.kind === 'script') {
      const scriptSize = Math.max(9.5, Math.round(size * 0.68));
      return (
        <View key={key} style={styles.scriptGroup}>
          {renderNodes([node.base], size, color, accentColor, `${key}_b`, textStyle)}
          {node.sup && node.sub ? (
            <View style={styles.dualScriptCol}>
              <View style={styles.inlineRow}>
                {renderNodes(node.sup, scriptSize, color, accentColor, `${key}_u`, textStyle)}
              </View>
              <View style={styles.inlineRow}>
                {renderNodes(node.sub, scriptSize, color, accentColor, `${key}_l`, textStyle)}
              </View>
            </View>
          ) : node.sup ? (
            <View style={[styles.supWrap, { marginBottom: Math.round(size * 0.42) }]}>
              {renderNodes(node.sup, scriptSize, color, accentColor, `${key}_u`, textStyle)}
            </View>
          ) : node.sub ? (
            <View style={[styles.subWrap, { marginTop: Math.round(size * 0.36) }]}>
              {renderNodes(node.sub, scriptSize, color, accentColor, `${key}_l`, textStyle)}
            </View>
          ) : null}
        </View>
      );
    }

    return null;
  });
}

export function MathEquation({
  expression,
  size = 15,
  color = '#E2E8F0',
  accentColor = '#7DD3FC',
  align = 'center',
  style,
  textStyle,
}: MathEquationProps) {
  const normalized = preprocessExpression(expression);
  const ast = parseMath(normalized);

  return (
    <View
      style={[
        styles.container,
        align === 'center' ? styles.alignCenter : styles.alignLeft,
        style,
      ]}
    >
      {renderNodes(ast, size, color, accentColor, 'eq', textStyle)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    rowGap: 4,
  },
  alignCenter: {
    justifyContent: 'center',
  },
  alignLeft: {
    justifyContent: 'flex-start',
  },
  baseText: {
    fontFamily: MATH_SERIF,
    letterSpacing: 0.1,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fracCol: {
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 3,
  },
  fracRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  fracBar: {
    height: 1.25,
    alignSelf: 'stretch',
    marginVertical: 2,
    opacity: 0.9,
  },
  bigOpCol: {
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 3,
  },
  bigOpLimitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sqrtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 1,
  },
  sqrtVinculum: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1.2,
    paddingHorizontal: 2,
    paddingTop: 1,
  },
  scriptGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dualScriptCol: {
    justifyContent: 'space-between',
    marginLeft: 0.5,
  },
  supWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 0.5,
  },
  subWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 0.5,
  },
});
