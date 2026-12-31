import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  Crown,
  Download,
  Flame,
  Gift,
  Layers,
  Lock,
  Mic,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { webApi, type WebDomainProposal, type WebDomainSummary } from '../api/client';
import {
  BadVsFixedTraceDiagram,
  PerceptronActivationDiagram,
  VoiceBarRaiserSimulator,
} from '../components/HyperrealDiagrams';
import { FALLBACK_DOMAINS, FALLBACK_PROPOSALS } from '../data/domainsFallback';

interface LandingPageProps {
  onOpenAdmin: () => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

const AppleLogoSvg = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.67-.81 1.12-1.94 1-3.08-.96.04-2.13.64-2.82 1.45-.61.7-.15 1.85-.01 1.98.05.05 1.15.46 1.83-.35z" />
  </svg>
);

const PlayStoreSvg = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 01-.61-.92V2.734a1 1 0 01.609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.198l2.807 1.626a1 1 0 010 1.73l-2.808 1.626L15.206 12l2.492-2.491zM5.864 2.658L16.8 8.99l-2.302 2.302-8.634-8.634z" />
  </svg>
);

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenAdmin,
  canInstallPwa,
  onInstallPwa,
}) => {
  const [domains, setDomains] = useState<WebDomainSummary[]>(FALLBACK_DOMAINS);
  const [proposals, setProposals] = useState<WebDomainProposal[]>(FALLBACK_PROPOSALS);
  const [apiLive, setApiLive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [upvoted, setUpvoted] = useState<Record<string, boolean>>({});
  const [proposeOpen, setProposeOpen] = useState(false);
  const [storeToast, setStoreToast] = useState<string | null>(null);

  // Proposal form state
  const [propName, setPropName] = useState('');
  const [propRole, setPropRole] = useState('');
  const [propRationale, setPropRationale] = useState('');
  const [propSubmitting, setPropSubmitting] = useState(false);
  const [propMsg, setPropMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [liveDomains, liveProposals] = await Promise.all([
          webApi.listDomains(),
          webApi.listProposals(),
        ]);
        if (!active) return;
        if (liveDomains.length > 0) setDomains(liveDomains);
        if (liveProposals.length > 0) setProposals(liveProposals);
        setApiLive(true);
      } catch {
        // Static / offline mode seamlessly uses rich fallback catalog
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filteredDomains = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return domains;
    return domains.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.shortName.toLowerCase().includes(q) ||
        d.tagline.toLowerCase().includes(q) ||
        d.topics.some((t) => t.name.toLowerCase().includes(q))
    );
  }, [domains, searchQuery]);

  const totalLessons = useMemo(
    () => domains.reduce((sum, d) => sum + (d.lessonCount || 0), 0),
    [domains]
  );
  const totalQuestions = useMemo(
    () => domains.reduce((sum, d) => sum + (d.questionCount || 0), 0),
    [domains]
  );

  const handleStoreClick = (store: 'App Store (iOS)' | 'Google Play (Android)') => {
    setStoreToast(
      `${store} release package (com.vivavoce.app) is queued for App Store review. Install the VivaVoce PWA right now or run the Expo iOS build!`
    );
    window.setTimeout(() => setStoreToast(null), 5000);
  };

  const handleUpvote = async (id: string) => {
    if (upvoted[id]) return;
    setUpvoted((prev) => ({ ...prev, [id]: true }));
    setProposals((prev) =>
      prev.map((p) => (p.id === id ? { ...p, upvotes: p.upvotes + 1 } : p))
    );
    try {
      const updated = await webApi.upvoteProposal(id);
      setProposals((prev) => prev.map((p) => (p.id === id ? updated : p)));
    } catch {
      // keep optimistic count in static preview
    }
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (propName.trim().length < 2) {
      setPropMsg('Please enter a domain name (at least 2 characters).');
      return;
    }
    setPropSubmitting(true);
    setPropMsg(null);
    try {
      const created = await webApi.createProposal({
        proposedName: propName.trim(),
        targetRole: propRole.trim() || undefined,
        rationale: propRationale.trim() || undefined,
      });
      setProposals((prev) => {
        const exists = prev.some((p) => p.id === created.id);
        return exists
          ? prev.map((p) => (p.id === created.id ? created : p))
          : [created, ...prev];
      });
      setUpvoted((prev) => ({ ...prev, [created.id]: true }));
      setPropName('');
      setPropRole('');
      setPropRationale('');
      setProposeOpen(false);
    } catch {
      // Static preview fallback: add locally so user sees immediate feedback
      const localProp: WebDomainProposal = {
        id: `local-${Date.now()}`,
        proposedName: propName.trim(),
        suggestedSlug: propName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        tagline: '',
        targetRole: propRole.trim() || 'Senior Software Engineer',
        rationale: propRationale.trim(),
        accentHex: '#06E5C3',
        secondaryHex: '#8B5CF6',
        iconName: 'sparkles',
        proposedByName: 'Web Visitor',
        upvotes: 1,
        status: 'pending',
        refinedCurriculum: [],
        sttGlossary: [],
        adminNotes: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setProposals((prev) => [localProp, ...prev]);
      setPropName('');
      setPropRole('');
      setPropRationale('');
      setProposeOpen(false);
    } finally {
      setPropSubmitting(false);
    }
  };

  return (
    <div className="page-shell">
      {/* Ambient Obsidian-Aurora Backdrop */}
      <div className="aurora-canvas" aria-hidden="true">
        <div className="aurora-orb one" />
        <div className="aurora-orb two" />
        <div className="aurora-orb three" />
      </div>
      <div className="grid-overlay" aria-hidden="true" />

      {/* Sticky Glass Navigation */}
      <header className="navbar">
        <div className="container nav-inner">
          <a href="#top" className="brand-lockup">
            <img src="./icons/icon-192.png" alt="VivaVoce" className="brand-icon" />
            <span>VivaVoce</span>
            <span className="brand-pill">BAR RAISER</span>
          </a>

          <nav className="nav-links" aria-label="Primary">
            <a href="#diagrams">Hyperreal Diagrams</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#domains">Domains</a>
            <a href="#pricing">Pricing</a>
          </nav>

          <div className="nav-actions">
            {canInstallPwa ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onInstallPwa}>
                <Download size={14} /> Install App
              </button>
            ) : null}
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenAdmin}>
              <Shield size={14} /> Admin Portal
            </button>
            <a href="#download" className="btn btn-primary btn-sm">
              Get VivaVoce <ArrowRight size={14} />
            </a>
          </div>
        </div>
      </header>

      {/* Store Toast */}
      {storeToast ? (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 90,
            maxWidth: 420,
            padding: '14px 16px',
            borderRadius: 14,
            background: '#0f172a',
            border: '1px solid rgba(6,229,195,0.55)',
            boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
            fontSize: 13,
            color: '#e2e8f0',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
          }}
        >
          <Sparkles size={16} color="#06e5c3" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{storeToast}</span>
        </div>
      ) : null}

      {/* HERO SECTION */}
      <section id="top" className="hero">
        <div className="container hero-grid">
          <div>
            <div className="eyebrow">
              <Mic size={13} />
              VOICE-FIRST · VISUAL-FIRST · 9 ANTI-LENIENCY GUARDRAILS
            </div>
            <h1 className="hero-title">
              Speak it right. <span className="gradient-text">Earn the bar.</span>
            </h1>
            <p className="hero-copy">
              VivaVoce trains engineers to master real production systems—and defend them aloud under
              Bar-Raiser scrutiny. Swipe through interactive traces, vector math diagrams, and
              code-cloze slides, then answer by voice against a strict rubric + articulation engine
              that never hands out free points.
            </p>

            {/* Primary App Store & Google Play CTAs */}
            <div id="download" className="store-row">
              <button
                type="button"
                className="store-badge"
                onClick={() => handleStoreClick('App Store (iOS)')}
              >
                <AppleLogoSvg />
                <span style={{ textAlign: 'left' }}>
                  <span className="store-badge-sub">Download on the</span>
                  <span className="store-badge-title">App Store</span>
                </span>
              </button>

              <button
                type="button"
                className="store-badge"
                onClick={() => handleStoreClick('Google Play (Android)')}
              >
                <PlayStoreSvg />
                <span style={{ textAlign: 'left' }}>
                  <span className="store-badge-sub">Get it on</span>
                  <span className="store-badge-title">Google Play</span>
                </span>
              </button>

              {canInstallPwa ? (
                <button type="button" className="btn btn-primary" onClick={onInstallPwa}>
                  <Download size={16} /> Install Web PWA
                </button>
              ) : null}
            </div>

            {/* Live Stats Row */}
            <div className="hero-stats">
              <div className="stat-tile">
                <div className="stat-tile-val">{domains.length}</div>
                <div className="stat-tile-lbl">Core Domains</div>
              </div>
              <div className="stat-tile">
                <div className="stat-tile-val">{totalLessons}+</div>
                <div className="stat-tile-lbl">Visual Slides</div>
              </div>
              <div className="stat-tile">
                <div className="stat-tile-val">{totalQuestions.toLocaleString()}+</div>
                <div className="stat-tile-lbl">Voice Drills</div>
              </div>
              <div className="stat-tile">
                <div className="stat-tile-val" style={{ color: '#06e5c3' }}>
                  $2/mo
                </div>
                <div className="stat-tile-lbl">L1 Free Forever</div>
              </div>
            </div>
          </div>

          {/* Interactive Hero Simulator */}
          <VoiceBarRaiserSimulator />
        </div>
      </section>

      {/* HYPERREAL ANIMATED DIAGRAMS SHOWCASE */}
      <section id="diagrams" className="section">
        <div className="container">
          <div className="section-header">
            <div className="section-kicker">Interactive Visual Learning · Zero Fluff</div>
            <h2 className="section-title">
              Real production traces & textbook vector diagrams—never static walls of text.
            </h2>
            <p className="section-desc">
              Every VivaVoce lesson is anchored to a domain-authentic artifact: interactive Bad ⇄ Fixed
              latency waterfalls, animated neural architectures with real mathematical equations,
              production terminal logs, and executable code comparisons with explicit runtime outputs.
            </p>
          </div>

          <div className="diagrams-grid">
            <BadVsFixedTraceDiagram />
            <PerceptronActivationDiagram />
          </div>
        </div>
      </section>

      {/* HOW IT WORKS — 3-STAGE MASTERY LOOP */}
      <section id="how-it-works" className="section">
        <div className="container">
          <div className="section-header">
            <div className="section-kicker">The Bar-Raiser Loop</div>
            <h2 className="section-title">
              Built to eliminate the illusion of competence.
            </h2>
            <p className="section-desc">
              Passive flashcards fool you into recognizing terms without being able to explain them
              in an interview room. VivaVoce forces active recall, strict claim verification, and
              spoken articulation mastery.
            </p>
          </div>

          <div className="domains-grid">
            <div className="glass-card domain-card">
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: 'rgba(6,229,195,0.14)',
                  border: '1px solid rgba(6,229,195,0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <BookOpen size={20} color="#06e5c3" />
              </div>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>
                1. Progressive Visual Lessons (L1 → L5)
              </h3>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                Master 15 canonical topics per domain in strict progression—starting with L1
                foundational fill-in-the-blank cloze and advancing to L5 multi-region war-room
                architecture, with inline checkpoints every few slides.
              </p>
            </div>

            <div className="glass-card domain-card">
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: 'rgba(139,92,246,0.14)',
                  border: '1px solid rgba(139,92,246,0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShieldCheck size={20} color="#a78bfa" />
              </div>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>
                2. Strict 9-Guardrail Voice & Articulation Grader
              </h3>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                Most LLMs grade lazily. VivaVoce enforces an 85/15 rubric ceiling, buzzword-soup traps,
                critical red-flag hard caps, and 5-dimension communication scoring (articulation
                clarity, STT slip inference, fillers, cadence, and executive confidence).
              </p>
            </div>

            <div className="glass-card domain-card">
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: 'rgba(245,158,11,0.14)',
                  border: '1px solid rgba(245,158,11,0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Lock size={20} color="#f59e0b" />
              </div>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>
                3. Ephemeral Answer Lock & FSRS Spaced Repetition
              </h3>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                See the ideal answer once immediately after grading. Swipe up to the next question
                and it locks forever—swipe right to review your own past transcript & score, then
                re-answer cleanly to climb from C to S-Rank.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SEARCHABLE DOMAINS & COMMUNITY PROPOSAL ENGINE */}
      <section id="domains" className="section">
        <div className="container">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 20,
              marginBottom: 28,
            }}
          >
            <div className="section-header" style={{ marginBottom: 0 }}>
              <div className="section-kicker">
                Searchable Curriculum · {apiLive ? 'Live Supabase Sync' : 'Launch Catalog'}
              </div>
              <h2 className="section-title">Explore domains or propose what we build next.</h2>
              <p className="section-desc">
                Search across {domains.length} active engineering tracks and 105+ interview topics.
                Missing your niche? Propose it—admins refine the syllabus and launch our skill-driven
                lesson generator directly from the Admin Portal.
              </p>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (searchQuery.trim().length >= 2) setPropName(searchQuery.trim());
                setProposeOpen(true);
              }}
            >
              <Plus size={16} /> Propose a Domain
            </button>
          </div>

          {/* Search Input */}
          <div style={{ position: 'relative', marginBottom: 24 }}>
            <Search
              size={17}
              color="#64748b"
              style={{ position: 'absolute', left: 15, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search domains or topics (e.g. GIL, CUPED, XGBoost, KV Cache, MCP, PagedAttention)..."
              style={{ paddingLeft: 44, paddingRight: 40, height: 48, fontSize: 15 }}
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                style={{
                  position: 'absolute',
                  right: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                }}
              >
                <X size={17} />
              </button>
            ) : null}
          </div>

          {/* Domain Results Grid */}
          {filteredDomains.length === 0 ? (
            <div
              className="glass-card"
              style={{ padding: 32, textAlign: 'center', marginBottom: 28 }}
            >
              <Sparkles size={26} color="#06e5c3" style={{ marginBottom: 10 }} />
              <h3 style={{ margin: '0 0 8px', fontFamily: 'var(--font-display)' }}>
                “{searchQuery.trim()}” isn’t live yet
              </h3>
              <p style={{ margin: '0 auto 18px', maxWidth: 480, color: 'var(--text-secondary)', fontSize: 14 }}>
                Propose this domain to our curriculum queue. Top-voted requests are refined by admins
                and generated into full L1–L5 visual lessons and strict voice drills.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setPropName(searchQuery.trim());
                  setProposeOpen(true);
                }}
              >
                <Plus size={15} /> Propose “{searchQuery.trim()}”
              </button>
            </div>
          ) : (
            <div className="domains-grid" style={{ marginBottom: 32 }}>
              {filteredDomains.map((dom) => (
                <div
                  key={dom.slug}
                  className="glass-card domain-card"
                  style={{ borderTop: `3px solid ${dom.accentHex}` }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>
                      {dom.name}
                    </h3>
                    <span
                      className="tag-pill"
                      style={{
                        background: `${dom.accentHex}1F`,
                        color: dom.accentHex,
                        border: `1px solid ${dom.accentHex}55`,
                      }}
                    >
                      L1–L5
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                    {dom.tagline}
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      gap: 14,
                      fontFamily: 'var(--font-mono)',
                      fontSize: 11.5,
                      color: '#cbd5e1',
                    }}
                  >
                    <span>{dom.lessonCount} visual slides</span>
                    <span>·</span>
                    <span>{dom.questionCount} voice drills</span>
                  </div>
                  <div className="topic-chips">
                    {dom.topics.slice(0, 5).map((t) => (
                      <span key={t.slug} className="topic-chip">
                        {t.name}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Community Proposals Roadmap */}
          <div className="glass-card" style={{ padding: 24 }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                marginBottom: 18,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Flame size={17} color="#f59e0b" />
                  <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>
                    Community Domain Requests
                  </h3>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                  Upvote the tracks you want next—admins launch full skill-validated generation jobs
                  straight from this queue.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setProposeOpen(true)}
              >
                <Plus size={14} /> Suggest Domain
              </button>
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              {proposals.slice(0, 6).map((prop) => {
                const isVoted = Boolean(upvoted[prop.id]);
                const statusColor =
                  prop.status === 'published'
                    ? '#10b981'
                    : prop.status === 'refining' || prop.status === 'generating'
                      ? '#06e5c3'
                      : '#a78bfa';

                return (
                  <div
                    key={prop.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 14,
                      padding: '12px 16px',
                      borderRadius: 14,
                      background: 'rgba(4,7,15,0.68)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontFamily: 'var(--font-display)', fontSize: 14.5 }}>
                          {prop.proposedName}
                        </strong>
                        <span
                          className="tag-pill"
                          style={{
                            color: statusColor,
                            background: `${statusColor}1A`,
                            border: `1px solid ${statusColor}55`,
                          }}
                        >
                          {prop.status.toUpperCase()}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                        {prop.targetRole} · Suggested by {prop.proposedByName}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleUpvote(prop.id)}
                      disabled={isVoted}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '8px 13px',
                        borderRadius: 999,
                        border: `1px solid ${isVoted ? '#06e5c3' : 'var(--border)'}`,
                        background: isVoted ? 'rgba(6,229,195,0.15)' : 'rgba(255,255,255,0.04)',
                        color: isVoted ? '#06e5c3' : '#f8fafc',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: isVoted ? 'default' : 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <ArrowUp size={14} /> {prop.upvotes}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* TRANSPARENT PRICING */}
      <section id="pricing" className="section">
        <div className="container">
          <div className="section-header">
            <div className="section-kicker">Accessible Pricing · Invite-to-Unlock</div>
            <h2 className="section-title">Start Level 1 free forever. Upgrade for $2/month.</h2>
            <p className="section-desc">
              Every learner gets unlimited Level 1 fill-in-the-blank drills and all illustrated
              domain cheatsheets free. Invite peers (+250 bonus points each) to unlock upper levels
              without paying, or go Pro for $2/month.
            </p>
          </div>

          <div className="pricing-grid">
            <div className="glass-card pricing-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#94a3b8' }}>
                <Gift size={17} color="#06e5c3" />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700 }}>
                  STARTER FREE
                </span>
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 38, fontWeight: 800 }}>
                $0 <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>/ forever</span>
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10, fontSize: 14, color: '#cbd5e1' }}>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#06e5c3" /> Unlimited Level 1 Cloze Drills</li>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#06e5c3" /> All Illustrated Domain Cheatsheets</li>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#06e5c3" /> +250 Bonus Pts per Invited Friend</li>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#06e5c3" /> Unlock L2–L5 Free with Points</li>
              </ul>
            </div>

            <div className="glass-card pricing-card featured">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: '#06e5c3' }}>
                  <Crown size={17} /> VIVAVOCE PRO
                </span>
                <span className="brand-pill">MOST POPULAR</span>
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 38, fontWeight: 800 }}>
                $2 <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>/ month</span>
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10, fontSize: 14, color: '#e2e8f0' }}>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#06e5c3" /> Full L1–L5 Principal War-Room Access</li>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#06e5c3" /> Unlimited Strict Voice + Articulation Grading</li>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#06e5c3" /> FSRS Spaced-Repetition Weakness Crusher</li>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#06e5c3" /> Timed Multi-Domain Mock Loops</li>
              </ul>
            </div>

            <div className="glass-card pricing-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#a78bfa' }}>
                <Layers size={17} />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700 }}>
                  CAREER ACCELERATOR
                </span>
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 38, fontWeight: 800 }}>
                $5 <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>/ month</span>
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10, fontSize: 14, color: '#cbd5e1' }}>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#a78bfa" /> Everything in VivaVoce Pro</li>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#a78bfa" /> Priority Multi-Model LLM Grading</li>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#a78bfa" /> Priority Domain Proposal Voting</li>
                <li style={{ display: 'flex', gap: 8 }}><Check size={16} color="#a78bfa" /> Verified Interview Readiness Exports</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FINAL DOWNLOAD CTA BANNER & FOOTER */}
      <footer style={{ borderTop: '1px solid var(--border)', padding: '56px 0 42px' }}>
        <div className="container">
          <div
            className="glass-card"
            style={{
              padding: '34px 28px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 24,
              marginBottom: 38,
              background:
                'linear-gradient(135deg, rgba(6,229,195,0.12) 0%, rgba(16,23,41,0.92) 55%, rgba(139,92,246,0.14) 100%)',
            }}
          >
            <div>
              <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--font-display)', fontSize: 28 }}>
                Ready to defend your architecture out loud?
              </h2>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 15 }}>
                Download VivaVoce on iOS & Android or install the Web PWA in one tap.
              </p>
            </div>
            <div className="store-row">
              <button
                type="button"
                className="store-badge"
                onClick={() => handleStoreClick('App Store (iOS)')}
              >
                <AppleLogoSvg />
                <span style={{ textAlign: 'left' }}>
                  <span className="store-badge-sub">Download on the</span>
                  <span className="store-badge-title">App Store</span>
                </span>
              </button>
              <button
                type="button"
                className="store-badge"
                onClick={() => handleStoreClick('Google Play (Android)')}
              >
                <PlayStoreSvg />
                <span style={{ textAlign: 'left' }}>
                  <span className="store-badge-sub">Get it on</span>
                  <span className="store-badge-title">Google Play</span>
                </span>
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 14,
              fontSize: 13,
              color: 'var(--text-muted)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img src="./icons/icon-192.png" alt="VivaVoce" style={{ width: 24, height: 24, borderRadius: 6 }} />
              <span>© {new Date().getFullYear()} VivaVoce · Speak it right. Earn the bar.</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
              <a href="#diagrams">Diagrams</a>
              <a href="#domains">Domains</a>
              <a href="#pricing">Pricing</a>
              <a href="/privacy">Privacy</a>
              <a href="/terms">Terms</a>
              <a href="/support">Support</a>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onOpenAdmin}
                style={{ padding: '4px 8px' }}
              >
                Admin Portal →
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* PROPOSE A DOMAIN MODAL */}
      {proposeOpen ? (
        <div className="modal-overlay" onClick={() => setProposeOpen(false)}>
          <div className="glass-card modal-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} color="#06e5c3" />
                <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 19 }}>
                  Propose a New Domain
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setProposeOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              Suggest any engineering, science, or architecture domain. Admins review community
              requests, refine the 15-topic L1–L5 syllabus, and launch our skill-driven lesson
              generation engine.
            </p>

            <form onSubmit={handleSubmitProposal} style={{ display: 'grid', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', marginBottom: 5 }}>
                  DOMAIN NAME *
                </label>
                <input
                  className="input"
                  value={propName}
                  onChange={(e) => setPropName(e.target.value)}
                  placeholder="e.g. Distributed Systems, Kubernetes SRE, Rust"
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', marginBottom: 5 }}>
                  TARGET INTERVIEW ROLE
                </label>
                <input
                  className="input"
                  value={propRole}
                  onChange={(e) => setPropRole(e.target.value)}
                  placeholder="e.g. Staff Backend Engineer, SRE, Security Architect"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', marginBottom: 5 }}>
                  HANDS-ON SKILLS / TRACES TO INCLUDE
                </label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={propRationale}
                  onChange={(e) => setPropRationale(e.target.value)}
                  placeholder="What production failures, math diagrams, or debugging artifacts should it teach?"
                />
              </div>
              {propMsg ? <div style={{ color: '#fda4af', fontSize: 12.5 }}>{propMsg}</div> : null}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setProposeOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={propSubmitting}>
                  {propSubmitting ? 'Submitting...' : 'Submit Proposal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};
