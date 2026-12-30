import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Database,
  Flame,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import {
  getAdminToken,
  getApiBase,
  setAdminToken,
  setApiBase,
  webApi,
  type AdminCatalogPayload,
  type AdminGraderLabPayload,
  type AdminOverviewPayload,
  type AdminUserRow,
  type WebDomainProposal,
  type WebGenerationJob,
  type WebProposedTopic,
} from '../api/client';

type AdminTab = 'overview' | 'proposals' | 'catalog' | 'users' | 'grader';

interface AdminPortalProps {
  onBackToLanding: () => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({ onBackToLanding }) => {
  const [token, setTokenState] = useState<string | null>(() => getAdminToken());
  const [apiUrl, setApiUrl] = useState<string>(() => getApiBase());
  const [email, setEmail] = useState('admin@vivavo.app');
  const [password, setPassword] = useState('vivavo-admin-2026');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<string | null>(null);

  // Overview
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [reloadingCatalog, setReloadingCatalog] = useState(false);

  // Proposals & Generator
  const [proposals, setProposals] = useState<WebDomainProposal[]>([]);
  const [selectedPropId, setSelectedPropId] = useState<string | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [savingProp, setSavingProp] = useState(false);
  const [launchingGen, setLaunchingGen] = useState(false);
  const [jobs, setJobs] = useState<WebGenerationJob[]>([]);
  const [activeJob, setActiveJob] = useState<WebGenerationJob | null>(null);
  const [genLessonsCount, setGenLessonsCount] = useState(10);
  const [genQuestionsCount, setGenQuestionsCount] = useState(10);

  // Editable proposal fields
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editTagline, setEditTagline] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editGlossary, setEditGlossary] = useState('');
  const [editTopics, setEditTopics] = useState<WebProposedTopic[]>([]);

  // Content Bank
  const [catalog, setCatalog] = useState<AdminCatalogPayload | null>(null);
  const [catDomain, setCatDomain] = useState('');
  const [catQuery, setCatQuery] = useState('');

  // Users
  const [users, setUsers] = useState<AdminUserRow[]>([]);

  // Grader Lab
  const [labQuestionId, setLabQuestionId] = useState('');
  const [labTranscript, setLabTranscript] = useState(
    'In Python, default mutable arguments like lists are evaluated once at function definition time rather than on each call, causing state to leak across invocations. Use None as the default and instantiate a fresh list inside the function body.'
  );
  const [labDuration, setLabDuration] = useState(24);
  const [labRunning, setLabRunning] = useState(false);
  const [labOutput, setLabOutput] = useState<AdminGraderLabPayload | null>(null);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const syncEditableProposal = useCallback((p: WebDomainProposal | null) => {
    if (!p) return;
    setEditName(p.proposedName);
    setEditSlug(p.suggestedSlug);
    setEditTagline(p.tagline);
    setEditNotes(p.adminNotes);
    setEditGlossary((p.sttGlossary ?? []).join(', '));
    setEditTopics(p.refinedCurriculum ?? []);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!token) return;
    try {
      const [ov, props, jobList, cat, userList] = await Promise.all([
        webApi.adminOverview(),
        webApi.adminProposals(),
        webApi.adminListJobs(),
        webApi.adminCatalog(catDomain || undefined, catQuery || undefined),
        webApi.adminUsers(),
      ]);
      setOverview(ov);
      setProposals(props);
      setJobs(jobList);
      setCatalog(cat);
      setUsers(userList);

      if (!selectedPropId && props.length > 0) {
        setSelectedPropId(props[0]!.id);
        syncEditableProposal(props[0]!);
      }
      if (!labQuestionId && cat.questions.length > 0) {
        setLabQuestionId(cat.questions[0]!.id);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load admin data.';
      if (msg.toLowerCase().includes('auth') || msg.includes('401')) {
        setAdminToken(null);
        setTokenState(null);
      } else {
        flash(msg);
      }
    }
  }, [token, catDomain, catQuery, selectedPropId, labQuestionId, syncEditableProposal, flash]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Poll running generation job every 1.2s
  useEffect(() => {
    if (!activeJob || (activeJob.status !== 'running' && activeJob.status !== 'queued')) return;
    const timer = window.setInterval(async () => {
      try {
        const latest = await webApi.adminGetJob(activeJob.id);
        setActiveJob(latest);
        setJobs((prev) => prev.map((j) => (j.id === latest.id ? latest : j)));
        if (latest.status === 'completed' || latest.status === 'failed') {
          window.clearInterval(timer);
          void refreshAll();
          flash(
            latest.status === 'completed'
              ? `Published "${latest.domainName}" (${latest.lessonsGenerated} lessons, ${latest.questionsGenerated} drills)!`
              : `Generation failed: ${latest.errorMessage ?? 'unknown error'}`
          );
        }
      } catch {
        // ignore transient poll error
      }
    }, 1200);
    return () => window.clearInterval(timer);
  }, [activeJob, refreshAll, flash]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setAuthError(null);
    setApiBase(apiUrl);
    try {
      const res = await webApi.adminLogin({ email, password });
      setAdminToken(res.token);
      setTokenState(res.token);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Could not connect to VivaVoce API. Verify API URL is running.'
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setTokenState(null);
  };

  const selectedProposal = proposals.find((p) => p.id === selectedPropId) ?? null;

  const handleSelectProposal = (p: WebDomainProposal) => {
    setSelectedPropId(p.id);
    syncEditableProposal(p);
  };

  const handleAutoDraft = async () => {
    if (!selectedProposal) return;
    setDrafting(true);
    try {
      const res = await webApi.adminAutoDraftProposal(selectedProposal.id);
      setProposals((prev) => prev.map((p) => (p.id === res.proposal.id ? res.proposal : p)));
      syncEditableProposal(res.proposal);
      flash(`Drafted ${res.proposal.refinedCurriculum.length} progressive L1–L5 topics (${res.draftSource}).`);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Auto-draft failed.');
    } finally {
      setDrafting(false);
    }
  };

  const handleSaveProposal = async () => {
    if (!selectedProposal) return;
    setSavingProp(true);
    try {
      const updated = await webApi.adminUpdateProposal(selectedProposal.id, {
        proposedName: editName,
        suggestedSlug: editSlug,
        tagline: editTagline,
        adminNotes: editNotes,
        sttGlossary: editGlossary
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        refinedCurriculum: editTopics,
        status: selectedProposal.status === 'pending' ? 'refining' : selectedProposal.status,
      });
      setProposals((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      syncEditableProposal(updated);
      flash('Saved refined curriculum & metadata.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingProp(false);
    }
  };

  const handleLaunchGeneration = async () => {
    if (!selectedProposal) return;
    setLaunchingGen(true);
    try {
      // Save any edits first
      await webApi.adminUpdateProposal(selectedProposal.id, {
        proposedName: editName,
        suggestedSlug: editSlug,
        tagline: editTagline,
        adminNotes: editNotes,
        sttGlossary: editGlossary
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        refinedCurriculum: editTopics,
      });
      const job = await webApi.adminLaunchGeneration(selectedProposal.id, {
        targetLessons: genLessonsCount,
        targetQuestions: genQuestionsCount,
      });
      setActiveJob(job);
      setJobs((prev) => [job, ...prev]);
      flash(`Skill-Driven Generation Engine launched for "${editName}"!`);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not launch generation job.');
    } finally {
      setLaunchingGen(false);
    }
  };

  const handleReloadCatalog = async () => {
    setReloadingCatalog(true);
    try {
      const res = await webApi.adminReloadCatalog();
      flash(
        `Catalog reloaded: ${res.stats.domains} domains · ${res.stats.lessons} lessons · ${res.stats.questions} questions.`
      );
      void refreshAll();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Catalog reload failed.');
    } finally {
      setReloadingCatalog(false);
    }
  };

  const handleRunGraderLab = async () => {
    if (!labQuestionId || !labTranscript.trim()) return;
    setLabRunning(true);
    try {
      const out = await webApi.adminGraderLab({
        questionId: labQuestionId,
        transcript: labTranscript.trim(),
        durationSec: labDuration,
      });
      setLabOutput(out);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Grader Lab run failed.');
    } finally {
      setLabRunning(false);
    }
  };

  // =========================================================================
  // LOGIN VIEW
  // =========================================================================
  if (!token) {
    return (
      <div
        className="page-shell"
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <div className="aurora-canvas" aria-hidden="true">
          <div className="aurora-orb one" />
          <div className="aurora-orb two" />
        </div>

        <div className="glass-card" style={{ width: '100%', maxWidth: 440, padding: 28 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onBackToLanding}
            style={{ marginBottom: 14, paddingLeft: 0 }}
          >
            <ArrowLeft size={14} /> Back to VivaVoce Landing
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 10 }}>
            <img src="./icons/icon-192.png" alt="VivaVoce" className="brand-icon" />
            <div>
              <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 22 }}>
                VivaVoce Admin Portal
              </h1>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Curriculum Refinement · Skill Generator · Grader Lab
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} style={{ display: 'grid', gap: 13, marginTop: 18 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', marginBottom: 5 }}>
                VIVAVOCE API BASE URL
              </label>
              <input
                className="input"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="http://localhost:4000"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', marginBottom: 5 }}>
                ADMIN EMAIL
              </label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', marginBottom: 5 }}>
                PASSWORD
              </label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {authError ? (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'rgba(244,63,94,0.12)',
                  border: '1px solid rgba(244,63,94,0.35)',
                  color: '#fda4af',
                  fontSize: 12.5,
                }}
              >
                {authError}
              </div>
            ) : null}

            <button type="submit" className="btn btn-primary" disabled={loggingIn}>
              <Shield size={15} /> {loggingIn ? 'Authenticating...' : 'Sign In to Admin Portal'}
            </button>

            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textAlign: 'center' }}>
              Dev credentials pre-filled · Configure <code>VIVAVO_ADMIN_EMAIL</code> &{' '}
              <code>VIVAVO_ADMIN_PASSWORD</code> in production.
            </div>
          </form>
        </div>
      </div>
    );
  }

  // =========================================================================
  // AUTHENTICATED ADMIN CONSOLE
  // =========================================================================
  return (
    <div className="page-shell admin-layout">
      {/* Sidebar */}
      <aside className="admin-sidebar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src="./icons/icon-192.png" alt="VivaVoce" className="brand-icon" />
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 16 }}>
              VivaVoce Admin
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: '#06e5c3' }}>
              CONTROL PLANE
            </div>
          </div>
        </div>

        <nav style={{ display: 'grid', gap: 5 }}>
          {(
            [
              { id: 'overview', label: 'Overview & Health', icon: LayoutDashboard },
              {
                id: 'proposals',
                label: `Proposals & Generator (${overview?.stats.pendingProposals ?? proposals.length})`,
                icon: Wand2,
              },
              { id: 'catalog', label: 'Content Bank', icon: BookOpen },
              { id: 'users', label: 'Users & Billing', icon: Users },
              { id: 'grader', label: '9-Guardrail Grader Lab', icon: FlaskConical },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`admin-nav-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div style={{ marginTop: 'auto', display: 'grid', gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBackToLanding}>
            <ArrowLeft size={14} /> Public Landing
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="admin-main">
        {toast ? (
          <div
            style={{
              marginBottom: 16,
              padding: '11px 15px',
              borderRadius: 12,
              background: 'rgba(6,229,195,0.12)',
              border: '1px solid rgba(6,229,195,0.45)',
              color: '#a7f3d0',
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <CheckCircle2 size={15} /> {toast}
          </div>
        ) : null}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && overview ? (
          <div style={{ display: 'grid', gap: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 26 }}>
                  Platform Overview
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  Live telemetry across {overview.system.contentSource} · Active grader:{' '}
                  <code>{overview.system.gradingProvider}</code>
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleReloadCatalog}
                disabled={reloadingCatalog}
              >
                <RefreshCw size={14} /> {reloadingCatalog ? 'Reloading...' : 'Hot-Reload Supabase Catalog'}
              </button>
            </div>

            <div className="kpi-grid">
              {[
                { label: 'Active Domains', val: overview.stats.totalDomains, color: '#06e5c3' },
                { label: 'Visual Lessons', val: overview.stats.totalLessons, color: '#38bdf8' },
                { label: 'Voice Drills', val: overview.stats.totalQuestions, color: '#a78bfa' },
                { label: 'Pending Proposals', val: overview.stats.pendingProposals, color: '#f59e0b' },
                { label: 'Registered Learners', val: overview.stats.totalUsers, color: '#f8fafc' },
                { label: 'Pro / Team Paid', val: overview.stats.proUsers, color: '#10b981' },
                { label: 'Avg Technical Score', val: `${overview.stats.avgScore}%`, color: '#38bdf8' },
                {
                  label: 'Avg Articulation',
                  val:
                    overview.stats.avgCommunicationScore !== null
                      ? `${overview.stats.avgCommunicationScore}%`
                      : '—',
                  color: '#06e5c3',
                },
              ].map((kpi) => (
                <div key={kpi.label} className="glass-card" style={{ padding: 18 }}>
                  <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                    {kpi.label.toUpperCase()}
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 28,
                      fontWeight: 800,
                      color: kpi.color,
                      marginTop: 6,
                    }}
                  >
                    {kpi.val}
                  </div>
                </div>
              ))}
            </div>

            {/* Domain Distribution Table */}
            <div className="glass-card" style={{ padding: 20 }}>
              <h2 style={{ margin: '0 0 14px', fontFamily: 'var(--font-display)', fontSize: 17 }}>
                Live Domain Inventory
              </h2>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Domain</th>
                    <th>Slug</th>
                    <th>Topics</th>
                    <th>Lessons</th>
                    <th>Questions</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.domains.map((d) => (
                    <tr key={d.slug}>
                      <td>
                        <span
                          style={{
                            display: 'inline-block',
                            width: 9,
                            height: 9,
                            borderRadius: 99,
                            background: d.accentHex,
                            marginRight: 8,
                          }}
                        />
                        <strong>{d.name}</strong>
                      </td>
                      <td>
                        <code>{d.slug}</code>
                      </td>
                      <td>{d.topicCount}</td>
                      <td>{d.lessonCount}</td>
                      <td>{d.questionCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* TAB 2: DOMAIN PROPOSALS & SKILL-DRIVEN GENERATION ENGINE */}
        {activeTab === 'proposals' ? (
          <div style={{ display: 'grid', gap: 20 }}>
            <div>
              <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 26 }}>
                Domain Proposals & Skill-Driven Generator
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Review learner proposals, refine the progressive L1–L5 syllabus, and launch our
                skill-validated lesson & strict-rubric generation engine.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(260px, 0.36fr) minmax(0, 0.64fr)',
                gap: 18,
                alignItems: 'start',
              }}
            >
              {/* Left Queue */}
              <div className="glass-card" style={{ padding: 14, display: 'grid', gap: 8 }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', padding: '4px 6px' }}>
                  PROPOSAL QUEUE ({proposals.length})
                </div>
                {proposals.map((p) => {
                  const isSel = p.id === selectedPropId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectProposal(p)}
                      style={{
                        textAlign: 'left',
                        padding: 12,
                        borderRadius: 12,
                        border: `1px solid ${isSel ? '#06e5c3' : 'var(--border)'}`,
                        background: isSel ? 'rgba(6,229,195,0.1)' : 'rgba(4,7,15,0.6)',
                        color: 'var(--text)',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong style={{ fontSize: 13.5 }}>{p.proposedName}</strong>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: '#06e5c3' }}>
                          ▲ {p.upvotes}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                        {p.status.toUpperCase()} · {p.refinedCurriculum.length} topics drafted
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Refinement Studio & Generator */}
              {selectedProposal ? (
                <div className="glass-card" style={{ padding: 20, display: 'grid', gap: 15 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 19 }}>
                        Refinement Studio: {selectedProposal.proposedName}
                      </h2>
                      <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        Requested by {selectedProposal.proposedByName} ({selectedProposal.targetRole})
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={handleAutoDraft}
                        disabled={drafting}
                      >
                        <Sparkles size={14} /> {drafting ? 'Drafting...' : 'AI Auto-Draft 15 Topics'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={handleSaveProposal}
                        disabled={savingProp}
                      >
                        {savingProp ? 'Saving...' : 'Save Draft'}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginBottom: 4 }}>
                        DOMAIN NAME
                      </label>
                      <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginBottom: 4 }}>
                        DOMAIN SLUG
                      </label>
                      <input className="input" value={editSlug} onChange={(e) => setEditSlug(e.target.value)} />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginBottom: 4 }}>
                      TAGLINE
                    </label>
                    <input className="input" value={editTagline} onChange={(e) => setEditTagline(e.target.value)} />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginBottom: 4 }}>
                      STT WHISPER GLOSSARY (COMMA-SEPARATED DOMAIN JARGON)
                    </label>
                    <input className="input" value={editGlossary} onChange={(e) => setEditGlossary(e.target.value)} />
                  </div>

                  {/* Editable Progressive Topics */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                        REFINED L1→L5 PROGRESSIVE TOPICS ({editTopics.length})
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          setEditTopics((prev) => [
                            ...prev,
                            {
                              order: prev.length + 1,
                              slug: `topic-${prev.length + 1}`,
                              name: 'New Core Topic',
                              level: Math.min(5, Math.ceil((prev.length + 1) / 3)) as 1 | 2 | 3 | 4 | 5,
                              description: 'Hands-on production skill.',
                            },
                          ])
                        }
                      >
                        <Plus size={13} /> Add Topic
                      </button>
                    </div>

                    {editTopics.length === 0 ? (
                      <div
                        style={{
                          padding: 16,
                          borderRadius: 12,
                          border: '1px dashed var(--border)',
                          fontSize: 13,
                          color: 'var(--text-secondary)',
                          textAlign: 'center',
                        }}
                      >
                        Click <strong>AI Auto-Draft 15 Topics</strong> above to synthesize a complete
                        progressive L1→L5 curriculum automatically.
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gap: 6, maxHeight: 240, overflowY: 'auto', paddingRight: 4 }}>
                        {editTopics.map((t, idx) => (
                          <div
                            key={`${t.slug}-${idx}`}
                            style={{
                              display: 'grid',
                              gridTemplateColumns: '64px 1fr 34px',
                              gap: 8,
                              alignItems: 'center',
                            }}
                          >
                            <select
                              className="select"
                              value={t.level}
                              onChange={(e) => {
                                const lvl = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                                setEditTopics((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, level: lvl } : item))
                                );
                              }}
                              style={{ padding: '7px 8px', fontSize: 12 }}
                            >
                              {[1, 2, 3, 4, 5].map((l) => (
                                <option key={l} value={l}>
                                  L{l}
                                </option>
                              ))}
                            </select>
                            <input
                              className="input"
                              value={t.name}
                              onChange={(e) =>
                                setEditTopics((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, name: e.target.value } : item
                                  )
                                )
                              }
                              style={{ padding: '7px 10px', fontSize: 13 }}
                            />
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() =>
                                setEditTopics((prev) => prev.filter((_, i) => i !== idx))
                              }
                              style={{ padding: 6 }}
                            >
                              <Trash2 size={14} color="#fda4af" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Launch Generation Engine Box */}
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 14,
                      background: 'rgba(6,229,195,0.08)',
                      border: '1px solid rgba(6,229,195,0.35)',
                      display: 'grid',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <strong style={{ fontFamily: 'var(--font-display)', fontSize: 15, color: '#06e5c3' }}>
                          Skill-Driven Lesson & Rubric Generation Engine
                        </strong>
                        <p style={{ margin: '3px 0 0', fontSize: 12, color: '#cbd5e1' }}>
                          Enforces Bad⇄Fixed traces, `# -&gt;` code outputs, zero fake grids, 85/15 strict rubrics & live catalog hot-reload.
                        </p>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <label style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                          Lessons
                          <input
                            type="number"
                            min={5}
                            max={15}
                            value={genLessonsCount}
                            onChange={(e) => setGenLessonsCount(Number(e.target.value))}
                            className="input"
                            style={{ width: 64, marginLeft: 6, padding: '6px 8px' }}
                          />
                        </label>
                        <label style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                          Drills
                          <input
                            type="number"
                            min={5}
                            max={15}
                            value={genQuestionsCount}
                            onChange={(e) => setGenQuestionsCount(Number(e.target.value))}
                            className="input"
                            style={{ width: 64, marginLeft: 6, padding: '6px 8px' }}
                          />
                        </label>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={handleLaunchGeneration}
                          disabled={launchingGen || activeJob?.status === 'running'}
                        >
                          <Play size={15} /> {launchingGen ? 'Launching...' : 'Launch Generator'}
                        </button>
                      </div>
                    </div>

                    {/* Live Job Progress & Terminal Tail */}
                    {activeJob ? (
                      <div style={{ display: 'grid', gap: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                          <span>
                            JOB: <strong>{activeJob.domainName}</strong> · Stage: {activeJob.stage}
                          </span>
                          <span style={{ color: '#06e5c3' }}>
                            {activeJob.progressPct}% ({activeJob.lessonsGenerated} lessons · {activeJob.questionsGenerated} drills)
                          </span>
                        </div>
                        <div style={{ height: 8, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                          <div
                            style={{
                              height: '100%',
                              width: `${activeJob.progressPct}%`,
                              background: 'linear-gradient(90deg, #06e5c3, #8b5cf6)',
                              transition: 'width 0.35s ease',
                            }}
                          />
                        </div>
                        <div className="terminal-log">
                          {activeJob.logs.map((entry, idx) => (
                            <div
                              key={idx}
                              style={{
                                color:
                                  entry.level === 'error'
                                    ? '#fda4af'
                                    : entry.level === 'success'
                                      ? '#6ee7b7'
                                      : entry.level === 'warn'
                                        ? '#fcd34d'
                                        : '#cbd5e1',
                              }}
                            >
                              [{entry.ts.slice(11, 19)}] {entry.message}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Recent Jobs History */}
                  {jobs.length > 0 ? (
                    <div>
                      <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginBottom: 6 }}>
                        RECENT GENERATION JOBS ({jobs.length})
                      </div>
                      <div style={{ display: 'grid', gap: 6 }}>
                        {jobs.slice(0, 4).map((j) => (
                          <div
                            key={j.id}
                            onClick={() => setActiveJob(j)}
                            style={{
                              cursor: 'pointer',
                              display: 'flex',
                              justifyContent: 'space-between',
                              padding: '8px 12px',
                              borderRadius: 10,
                              background: 'rgba(4,7,15,0.6)',
                              border: '1px solid var(--border)',
                              fontSize: 12,
                            }}
                          >
                            <span>
                              <strong>{j.domainName}</strong> · {j.lessonsGenerated} lessons / {j.questionsGenerated} drills
                            </span>
                            <span style={{ fontFamily: 'var(--font-mono)', color: j.status === 'completed' ? '#10b981' : '#f59e0b' }}>
                              {j.status.toUpperCase()} ({j.progressPct}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* TAB 3: CONTENT BANK MANAGER */}
        {activeTab === 'catalog' && catalog ? (
          <div style={{ display: 'grid', gap: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 26 }}>
                  Content Bank Manager
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  Inspect illustrated lessons, diagram artifacts, production traps, and strict rubrics.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <select
                  className="select"
                  value={catDomain}
                  onChange={(e) => setCatDomain(e.target.value)}
                  style={{ width: 170 }}
                >
                  <option value="">All Domains</option>
                  {overview?.domains.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <input
                  className="input"
                  value={catQuery}
                  onChange={(e) => setCatQuery(e.target.value)}
                  placeholder="Filter lessons or diagram kind..."
                  style={{ width: 240 }}
                />
              </div>
            </div>

            <div className="glass-card" style={{ padding: 18, overflowX: 'auto' }}>
              <h3 style={{ margin: '0 0 12px', fontFamily: 'var(--font-display)', fontSize: 16 }}>
                Illustrated Lessons ({catalog.lessons.length} shown)
              </h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Domain</th>
                    <th>Lvl</th>
                    <th>Title</th>
                    <th>Artifact Kind</th>
                    <th>Production Trap</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {catalog.lessons.slice(0, 35).map((l) => (
                    <tr key={l.id}>
                      <td><code>{l.domainSlug}</code></td>
                      <td>L{l.level}</td>
                      <td><strong>{l.title}</strong></td>
                      <td><span className="topic-chip">{l.diagramKind}</span></td>
                      <td style={{ maxWidth: 320, color: 'var(--text-secondary)', fontSize: 12 }}>
                        {l.productionTrap}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={async () => {
                            try {
                              await webApi.adminDeleteLesson(l.id);
                              flash(`Deleted lesson ${l.id}.`);
                              void refreshAll();
                            } catch (err) {
                              flash(err instanceof Error ? err.message : 'Delete failed.');
                            }
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* TAB 4: USERS & BILLING MANAGER */}
        {activeTab === 'users' ? (
          <div style={{ display: 'grid', gap: 18 }}>
            <div>
              <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 26 }}>
                Users & Billing Operations
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Manage learner tiers, level unlocks, and referral bonus points in real time.
              </p>
            </div>

            <div className="glass-card" style={{ padding: 18, overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Learner</th>
                    <th>Tier</th>
                    <th>Unlocked</th>
                    <th>Bonus Pts</th>
                    <th>Attempts / Avg</th>
                    <th>Quick Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.displayName}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {u.email ?? 'Guest'} · {u.targetRole}
                        </div>
                      </td>
                      <td>
                        <span className="brand-pill">{u.subscriptionTier.toUpperCase()}</span>
                      </td>
                      <td>L1–L{u.unlockedMaxLevel}</td>
                      <td>
                        <code>{u.bonusPoints} pts</code>
                      </td>
                      <td>
                        {u.attemptsCount} ({u.avgScore}%)
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              await webApi.adminPatchUserBilling(u.id, {
                                tier: u.subscriptionTier === 'free' ? 'pro' : 'free',
                              });
                              flash(`Updated ${u.displayName}'s subscription tier.`);
                              void refreshAll();
                            }}
                          >
                            {u.subscriptionTier === 'free' ? 'Grant Pro' : 'Set Free'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              await webApi.adminPatchUserBilling(u.id, { addBonusPoints: 250 });
                              flash(`Awarded +250 bonus points to ${u.displayName}.`);
                              void refreshAll();
                            }}
                          >
                            +250 Pts
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* TAB 5: LIVE 9-GUARDRAIL GRADER & ARTICULATION LAB */}
        {activeTab === 'grader' ? (
          <div style={{ display: 'grid', gap: 18 }}>
            <div>
              <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 26 }}>
                Live 9-Guardrail Grader & Articulation Lab
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Test any spoken transcript against the live Bar-Raiser technical rubric + 5-dimension
                voice articulation engine.
              </p>
            </div>

            <div className="glass-card" style={{ padding: 20, display: 'grid', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginBottom: 4 }}>
                    SELECT QUESTION
                  </label>
                  <select
                    className="select"
                    value={labQuestionId}
                    onChange={(e) => setLabQuestionId(e.target.value)}
                  >
                    {(catalog?.questions ?? []).map((q) => (
                      <option key={q.id} value={q.id}>
                        [{q.domainSlug.toUpperCase()} L{q.level}] {q.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginBottom: 4 }}>
                    DURATION (SEC)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={240}
                    className="input"
                    value={labDuration}
                    onChange={(e) => setLabDuration(Number(e.target.value))}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginBottom: 4 }}>
                  CANDIDATE SPOKEN TRANSCRIPT
                </label>
                <textarea
                  className="textarea"
                  rows={4}
                  value={labTranscript}
                  onChange={(e) => setLabTranscript(e.target.value)}
                />
              </div>

              <div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleRunGraderLab}
                  disabled={labRunning}
                >
                  <Activity size={15} /> {labRunning ? 'Running Bar-Raiser Grader...' : 'Run Strict Grading Audit'}
                </button>
              </div>
            </div>

            {labOutput ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
                <div className="glass-card" style={{ padding: 20, display: 'grid', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>Technical Verdict</h3>
                    <span className="brand-pill" style={{ fontSize: 13 }}>
                      RANK {labOutput.result.rank} · {labOutput.result.score}%
                    </span>
                  </div>
                  <div style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                    Provider: {labOutput.result.gradingMeta.provider} · {labOutput.result.gradingMeta.model} ({labOutput.result.gradingMeta.latencyMs}ms)
                  </div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {labOutput.result.claimGrades.map((c, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: 10,
                          borderRadius: 10,
                          background: 'rgba(4,7,15,0.65)',
                          border: '1px solid var(--border)',
                          fontSize: 12.5,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <strong>{c.label}</strong>
                          <span style={{ fontFamily: 'var(--font-mono)', color: c.verdict === 'full' ? '#10b981' : '#f59e0b' }}>
                            {c.pointsAwarded}/{c.maxPoints}
                          </span>
                        </div>
                        <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{c.reasoning}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="glass-card" style={{ padding: 20, display: 'grid', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>Voice & Articulation</h3>
                    <span className="brand-pill" style={{ fontSize: 13 }}>
                      {labOutput.result.communicationAssessment.overallScore}% ·{' '}
                      {labOutput.result.communicationAssessment.clarityLevel.toUpperCase()}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.55 }}>
                    {labOutput.result.communicationAssessment.summaryFeedback}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                    <div className="stat-tile">Articulation: {labOutput.result.communicationAssessment.dimensions.articulationClarity}%</div>
                    <div className="stat-tile">Grammar: {labOutput.result.communicationAssessment.dimensions.grammarAndStyle}%</div>
                    <div className="stat-tile">Fluency: {labOutput.result.communicationAssessment.dimensions.fluencyAndPacing}%</div>
                    <div className="stat-tile">Confidence: {labOutput.result.communicationAssessment.dimensions.executiveConfidence}%</div>
                  </div>
                  {labOutput.result.communicationAssessment.suspectedArticulationSlips.length > 0 ? (
                    <div style={{ fontSize: 12, color: '#fcd34d' }}>
                      <Flame size={13} style={{ marginRight: 5 }} />
                      Slips:{' '}
                      {labOutput.result.communicationAssessment.suspectedArticulationSlips
                        .map((s) => `"${s.spoken}" → "${s.intended}"`)
                        .join(', ')}
                    </div>
                  ) : null}
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    <Database size={12} style={{ marginRight: 5 }} />
                    {labOutput.result.communicationAssessment.wpm} WPM · {labOutput.result.communicationAssessment.fillerCount} fillers · {labOutput.result.communicationAssessment.hesitationCount} hesitations
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </main>
    </div>
  );
};
