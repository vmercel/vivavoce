import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { FONTS, RADII, useTheme } from '../../core';

export interface RichTextProps {
  /** Text that may contain Markdown (**bold**, *italic*, `inline code`, or fenced ```code``` blocks). */
  children: string | null | undefined;
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  numberOfLines?: number;
  /** Render fenced code blocks & bullet lists when true (automatically disabled if numberOfLines is set). */
  allowBlocks?: boolean;
  /** Override color used for inline `code` tokens. */
  codeColor?: string;
  /** Override color used for **bold** tokens (defaults to primary crisp text). */
  boldColor?: string;
}

type InlineToken =
  | { kind: 'text'; value: string }
  | { kind: 'code'; value: string }
  | { kind: 'bold'; value: string }
  | { kind: 'italic'; value: string };

/**
 * Strips Markdown punctuation cleanly for TTS narration or plain-text length calculations
 * without breaking snake_case identifiers or multiplication symbols.
 */
export function stripMarkdown(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, (_, code: string) => code.trim())
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*\n]+?)\*\*/g, '$1')
    .replace(/(^|[^\w])__([^_\n]+?)__(?=[^\w]|$)/g, '$1$2')
    .replace(/(^|[^\w*])\*([^\s*](?:[^*\n]*?[^\s*])?)\*(?=[^\w*]|$)/g, '$1$2')
    .replace(/^#{1,6}\s+/gm, '')
    .trim();
}

/**
 * Tokenizes inline Markdown (`code`, **bold**, __bold__, *italic*) while preserving
 * snake_case names (batch_size, max_queue_delay) and math expressions (a * b).
 */
export function parseInlineMarkdown(input: string): InlineToken[] {
  if (!input) return [];

  const tokens: InlineToken[] = [];
  // Priority: `inline code` > **bold** > __bold__ > *italic* (non-space boundaries)
  const pattern =
    /`([^`\n]+)`|\*\*([^*\n]+?)\*\*|(?<!\w)__([^_\n]+?)__(?!\w)|(?<!\*)\*([^\s*](?:[^*\n]*?[^\s*])?)\*(?!\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'text', value: input.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined) {
      tokens.push({ kind: 'code', value: match[1] });
    } else if (match[2] !== undefined) {
      tokens.push({ kind: 'bold', value: match[2] });
    } else if (match[3] !== undefined) {
      tokens.push({ kind: 'bold', value: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ kind: 'italic', value: match[4] });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    tokens.push({ kind: 'text', value: input.slice(lastIndex) });
  }

  return tokens;
}

export function renderInlineMarkdownNodes(
  input: string,
  opts: {
    isDark: boolean;
    boldColor: string;
    codeColor?: string;
    keyPrefix?: string;
  }
): React.ReactNode[] {
  const tokens = parseInlineMarkdown(input);
  const resolvedCodeColor = opts.codeColor ?? (opts.isDark ? '#7DD3FC' : '#0369A1');
  const codeBg = opts.isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(2, 132, 199, 0.10)';
  const prefix = opts.keyPrefix ?? 'md';

  return tokens.map((tok, idx) => {
    const key = `${prefix}-${idx}`;
    switch (tok.kind) {
      case 'code':
        return (
          <Text
            key={key}
            style={[
              styles.inlineCode,
              { color: resolvedCodeColor, backgroundColor: codeBg },
            ]}
          >
            {` ${tok.value} `}
          </Text>
        );
      case 'bold':
        return (
          <Text key={key} style={[styles.boldSpan, { color: opts.boldColor }]}>
            {tok.value}
          </Text>
        );
      case 'italic':
        return (
          <Text key={key} style={styles.italicSpan}>
            {tok.value}
          </Text>
        );
      default:
        return <React.Fragment key={key}>{tok.value}</React.Fragment>;
    }
  });
}

type BlockSegment =
  | { kind: 'text'; value: string }
  | { kind: 'codeblock'; lang: string; value: string };

function splitCodeFences(input: string): BlockSegment[] {
  const segments: BlockSegment[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\s*\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      const before = input.slice(lastIndex, match.index).trim();
      if (before) segments.push({ kind: 'text', value: before });
    }
    segments.push({
      kind: 'codeblock',
      lang: (match[1] || 'code').trim().toUpperCase(),
      value: (match[2] || '').replace(/\n+$/, ''),
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < input.length) {
    const rest = input.slice(lastIndex).trim();
    if (rest) segments.push({ kind: 'text', value: rest });
  }

  return segments;
}

/**
 * Clean native Markdown text renderer for Vivavo.
 * Drop-in replacement for <Text> that renders **bold**, *italic*, `inline code`,
 * and fenced ```code``` blocks without raw Markdown punctuation clutter.
 */
export function RichText({
  children,
  style,
  containerStyle,
  numberOfLines,
  allowBlocks = true,
  codeColor,
  boldColor,
}: RichTextProps) {
  const { colors, isDark } = useTheme();
  const raw = typeof children === 'string' ? children : '';
  if (!raw) return null;

  const resolvedBoldColor = boldColor ?? colors.text;

  // Inline-only mode when line clamping is requested or there are no fenced code blocks
  const hasFences = allowBlocks && !numberOfLines && raw.includes('```');
  if (!hasFences) {
    const cleaned = raw.replace(/^#{1,6}\s+/gm, '');
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {renderInlineMarkdownNodes(cleaned, {
          isDark,
          boldColor: resolvedBoldColor,
          codeColor,
        })}
      </Text>
    );
  }

  const blocks = splitCodeFences(raw);
  return (
    <View style={[styles.blocksWrap, containerStyle]}>
      {blocks.map((block, bIdx) => {
        if (block.kind === 'codeblock') {
          return (
            <View
              key={`cb-${bIdx}`}
              style={[
                styles.codeBlockBox,
                {
                  backgroundColor: isDark ? '#070B14' : '#0F172A',
                  borderColor: isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(15, 23, 42, 0.18)',
                },
              ]}
            >
              {block.lang && block.lang !== 'PLAINTEXT' ? (
                <Text style={styles.codeBlockLang}>{block.lang}</Text>
              ) : null}
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Text style={styles.codeBlockText}>{block.value}</Text>
              </ScrollView>
            </View>
          );
        }

        const cleaned = block.value.replace(/^#{1,6}\s+/gm, '');
        return (
          <Text key={`tx-${bIdx}`} style={style}>
            {renderInlineMarkdownNodes(cleaned, {
              isDark,
              boldColor: resolvedBoldColor,
              codeColor,
              keyPrefix: `b${bIdx}`,
            })}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  blocksWrap: {
    gap: 8,
  },
  inlineCode: {
    fontFamily: FONTS.mono,
    fontSize: 12.5,
    borderRadius: 4,
  },
  boldSpan: {
    fontFamily: FONTS.semiBold,
    fontWeight: '700',
  },
  italicSpan: {
    fontStyle: 'italic',
  },
  codeBlockBox: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 4,
  },
  codeBlockLang: {
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.8,
    color: '#38BDF8',
  },
  codeBlockText: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    lineHeight: 17.5,
    color: '#E2E8F0',
  },
});
