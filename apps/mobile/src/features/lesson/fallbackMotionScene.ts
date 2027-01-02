import type {
  LessonCard,
  MotionAccent,
  MotionSceneSpec,
} from '@vivavo/shared';
import { stripMarkdown } from '../../ui';

function clean(s?: string, max = 96): string {
  const txt = stripMarkdown(s ?? '')
    .replace(/[—–]/g, ', ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (txt.length <= max) return txt;
  const cut = txt.slice(0, max);
  const idx = cut.lastIndexOf(' ');
  return idx > max * 0.55 ? cut.slice(0, idx) : cut;
}

function splitHeadline(text: string): { white: string; accent: string } {
  const words = clean(text, 54).split(' ').filter(Boolean);
  if (words.length <= 2) {
    return { white: words[0] ?? 'Core Concept', accent: words[1] ?? '' };
  }
  const splitAt = Math.max(1, Math.ceil(words.length * 0.52));
  return {
    white: words.slice(0, splitAt).join(' '),
    accent: words.slice(splitAt).join(' '),
  };
}

/**
 * Deterministic client-side fallback that turns any LessonCard without a
 * pre-authored `motionScene` into a clean 4-beat Curious-Stack motion reel
 * so offline / bundled fallback cards never drop back to static prose.
 */
export function buildFallbackMotionScene(card: LessonCard): MotionSceneSpec {
  const titleParts = splitHeadline(card.title);
  const kicker = clean(card.kicker, 20).toUpperCase();
  const mechanism = clean(card.howToRead || card.factSummary, 95);
  const action = clean(card.actionStep || card.keyTakeaways[0] || card.factSummary, 95);
  const trap = clean(card.productionTrap, 95);
  const primaryAccent: MotionAccent =
    card.domainSlug === 'python'
      ? 'sky'
      : card.domainSlug === 'data-science'
        ? 'violet'
        : card.domainSlug === 'ml'
          ? 'emerald'
          : card.domainSlug === 'ai'
            ? 'rose'
            : card.domainSlug === 'genai'
              ? 'cyan'
              : card.domainSlug === 'agentic-ai'
                ? 'amber'
                : 'emerald';

  return {
    archetype: 'flow-network',
    categoryBadge: kicker || card.domainSlug.toUpperCase(),
    groupLeftLabel: 'INPUTS',
    nodes: [
      { id: 'in1', label: 'Request', icon: 'code', col: 0, row: 0, accent: 'sky' },
      { id: 'in2', label: 'Edge Case', icon: 'bolt', col: 0, row: 2, accent: 'amber' },
      { id: 'core', label: clean(card.title, 13), sublabel: 'Core Engine', icon: 'cpu', col: 1, row: 1, accent: primaryAccent },
      { id: 'out1', label: 'Safe Output', icon: 'shield', col: 2, row: 0, accent: 'emerald' },
      { id: 'out2', label: 'Prod Risk', icon: 'server', col: 2, row: 2, accent: 'rose' },
    ],
    edges: [
      { id: 'e1', from: 'in1', to: 'core' },
      { id: 'e2', from: 'core', to: 'out1' },
      { id: 'e3', from: 'in2', to: 'out2' },
    ],
    beats: [
      {
        beatNumber: 1,
        headlineWhite: titleParts.white,
        headlineAccent: titleParts.accent || 'explained simply.',
        accent: primaryAccent,
        narration: clean(card.factSummary, 110),
        durationMs: 4200,
        focusIds: ['in1', 'core', 'out1'],
        activeEdges: [{ edgeId: 'e1', packetLabel: 'input', tone: primaryAccent }],
        readout: {
          label: 'Core mental model:',
          value: clean(card.keyTakeaways[0] || card.title, 26),
          badge: 'Step 1',
          tone: primaryAccent,
        },
      },
      {
        beatNumber: 2,
        headlineWhite: 'How the mechanism',
        headlineAccent: 'actually works.',
        accent: 'cyan',
        narration: mechanism,
        durationMs: 4400,
        focusIds: ['core', 'out1'],
        activeEdges: [
          { edgeId: 'e1', tone: 'cyan' },
          { edgeId: 'e2', packetLabel: 'result', tone: 'emerald' },
        ],
        readout: {
          label: 'Key engineering signal:',
          value: clean(card.keyTakeaways[1] || mechanism, 26),
          badge: 'Verified',
          badgeTone: 'emerald',
          tone: 'cyan',
        },
      },
      {
        beatNumber: 3,
        headlineWhite: 'Watch out for',
        headlineAccent: 'this production trap.',
        accent: 'rose',
        narration: trap,
        durationMs: 4400,
        focusIds: ['in2', 'out2'],
        dangerIds: ['in2', 'out2'],
        activeEdges: [{ edgeId: 'e3', wireTag: 'unhandled failure', tone: 'rose' }],
        overlays: [{ type: 'alert', targetId: 'out2', tone: 'rose' }],
        readout: {
          label: 'What breaks at scale:',
          value: clean(trap, 28),
          badge: 'Trap',
          tone: 'rose',
        },
      },
      {
        beatNumber: 4,
        headlineWhite: 'Remember it:',
        headlineAccent: 'apply the safe rule.',
        accent: 'emerald',
        narration: action,
        durationMs: 4200,
        focusIds: ['in1', 'core', 'out1'],
        successIds: ['core', 'out1'],
        activeEdges: [
          { edgeId: 'e1', tone: 'emerald', encrypted: true },
          { edgeId: 'e2', packetLabel: 'safe', tone: 'emerald' },
        ],
        overlays: [{ type: 'check', targetId: 'out1', tone: 'emerald' }],
        readout: {
          label: 'Production rule:',
          value: clean(action, 28),
          badge: 'Safe',
          tone: 'emerald',
        },
      },
    ],
  };
}
