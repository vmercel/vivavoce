import React from 'react';
import { ArrowLeft, Mail, ShieldCheck, Trash2, HelpCircle, FileText } from 'lucide-react';

interface LegalSupportPageProps {
  page: 'privacy' | 'support' | 'terms';
  onBack: () => void;
}

export const LegalSupportPage: React.FC<LegalSupportPageProps> = ({ page, onBack }) => {
  return (
    <div className="page-shell" style={{ minHeight: '100vh', paddingBottom: 64 }}>
      <div className="aurora-canvas" aria-hidden="true">
        <div className="aurora-orb one" />
        <div className="aurora-orb two" />
      </div>

      <header className="navbar">
        <div className="container nav-inner">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
            <ArrowLeft size={15} /> Back to VivaVoce
          </button>
          <div style={{ display: 'flex', gap: 10 }}>
            <a href="/privacy" className="btn btn-ghost btn-sm">Privacy</a>
            <a href="/terms" className="btn btn-ghost btn-sm">Terms</a>
            <a href="/support" className="btn btn-ghost btn-sm">Support</a>
          </div>
        </div>
      </header>

      <main className="container" style={{ maxWidth: 820, paddingTop: 44 }}>
        {page === 'privacy' ? (
          <article className="glass-card" style={{ padding: 32, display: 'grid', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ShieldCheck size={24} color="#06e5c3" />
              <div>
                <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 28 }}>
                  VivaVoce Privacy Policy
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                  Effective Date: December 31, 2026 · App Bundle ID: com.vivavoce.ai
                </p>
              </div>
            </div>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>1. Data We Collect</h2>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65, fontSize: 14.5 }}>
                VivaVoce collects only the minimum data required to deliver voice-first technical
                interview practice and progress tracking:
              </p>
              <ul style={{ color: 'var(--text-secondary)', lineHeight: 1.7, fontSize: 14.5 }}>
                <li>
                  <strong>Contact &amp; Account Info:</strong> Display name, email address (verified
                  via 6-digit OTP), optional phone number (for account recovery, SMS OTP, and
                  interview reminders), and target engineering role. Guest mode requires no personal
                  contact info.
                </li>
                <li>
                  <strong>Voice Audio &amp; Transcripts:</strong> When you tap the microphone to
                  answer a question, your audio recording is transmitted securely over HTTPS for
                  speech-to-text transcription and rubric/articulation scoring. Audio files are not
                  used to train third-party models and are automatically purged according to your
                  in-app retention preference (default 30 days, or immediate deletion).
                </li>
                <li>
                  <strong>Learning Telemetry:</strong> Question scores, Elo tier, spaced-repetition
                  (FSRS) schedules, streaks, and domain proposals you choose to submit.
                </li>
              </ul>
            </section>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>2. How We Use Your Data</h2>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65, fontSize: 14.5 }}>
                We use your data strictly to transcribe spoken answers, grade technical accuracy
                and speaking articulation, schedule personalized spaced repetition, and sync your
                progress across devices. We <strong>never sell</strong> your personal data, never
                display third-party ads, and never track you across other apps or websites (App
                Tracking Transparency is not required because cross-app tracking is disabled).
              </p>
            </section>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>3. Data Export &amp; Account Deletion</h2>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65, fontSize: 14.5 }}>
                You can export your complete learning history or permanently delete your account
                and all associated transcripts, scores, and profile records at any time directly in
                the app under <strong>Profile → Privacy &amp; Data → Delete Account</strong>, or by
                emailing <a href="mailto:support@vivavoce.app" style={{ color: '#06e5c3' }}>support@vivavoce.app</a>.
              </p>
            </section>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>4. Contact</h2>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65, fontSize: 14.5 }}>
                Questions about privacy? Email{' '}
                <a href="mailto:support@vivavoce.app" style={{ color: '#06e5c3' }}>
                  support@vivavoce.app
                </a>
                .
              </p>
            </section>
          </article>
        ) : page === 'terms' ? (
          <article className="glass-card" style={{ padding: 32, display: 'grid', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <FileText size={24} color="#8b5cf6" />
              <div>
                <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 28 }}>
                  VivaVoce Terms of Service
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                  Effective Date: December 31, 2026
                </p>
              </div>
            </div>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>1. Use of VivaVoce</h2>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65, fontSize: 14.5 }}>
                VivaVoce provides educational technical lessons, interactive diagrams, and
                AI-assisted voice interview practice. Content is for educational preparation and
                professional skill development.
              </p>
            </section>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>2. Subscriptions &amp; Billing</h2>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65, fontSize: 14.5 }}>
                Level 1 drills and all domain lesson cheatsheets are free. Optional auto-renewing
                monthly subscriptions (<strong>VivaVoce Pro at $1.99/month</strong> and{' '}
                <strong>Career Accelerator at $4.99/month</strong>) unlock Levels 2 to 5 and unlimited
                mock interviews. Payment is charged to your Apple ID account at confirmation of
                purchase. Subscriptions renew automatically unless cancelled at least 24 hours
                before the end of the current period in your Apple Account Settings.
              </p>
            </section>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>3. Acceptable Use</h2>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65, fontSize: 14.5 }}>
                Users agree not to attempt prompt injection against the grading engine, scrape
                proprietary rubrics, or abuse API endpoints. Account deletion is available anytime
                under Profile settings.
              </p>
            </section>
          </article>
        ) : (
          <article className="glass-card" style={{ padding: 32, display: 'grid', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <HelpCircle size={24} color="#38bdf8" />
              <div>
                <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 28 }}>
                  VivaVoce Support
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                  Help Center · App Store Support · Account &amp; Billing Assistance
                </p>
              </div>
            </div>

            <div style={{ display: 'grid', gap: 12 }}>
              <div className="stat-tile" style={{ padding: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <Mail size={16} color="#06e5c3" />
                  <strong>Direct Engineering Support</strong>
                </div>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14 }}>
                  Email <a href="mailto:support@vivavoce.app" style={{ color: '#06e5c3' }}>support@vivavoce.app</a>. We respond within 24 hours for billing, microphone/STT issues, or domain requests.
                </p>
              </div>

              <div className="stat-tile" style={{ padding: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <Trash2 size={16} color="#fda4af" />
                  <strong>Account &amp; Data Deletion</strong>
                </div>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14 }}>
                  Open VivaVoce → <strong>Profile</strong> tab → <strong>Privacy &amp; Data</strong> →{' '}
                  <strong>Delete Account</strong> for immediate permanent removal of your profile,
                  attempts, and transcripts.
                </p>
              </div>
            </div>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>Frequently Asked Questions</h2>
              <ul style={{ color: 'var(--text-secondary)', lineHeight: 1.7, fontSize: 14.5 }}>
                <li>
                  <strong>Why does VivaVoce request Microphone access?</strong> VivaVoce is a
                  voice-first interview coach. You answer technical prompts aloud and receive strict
                  rubric and speaking articulation feedback.
                </li>
                <li>
                  <strong>How do I cancel or manage my subscription?</strong> Open iOS{' '}
                  <em>Settings → Apple Account → Subscriptions → VivaVoce</em>.
                </li>
                <li>
                  <strong>How do I request a new technical domain?</strong> Search for it in the{' '}
                  <em>Domains</em> tab and tap <strong>Propose a Domain</strong>, or submit on our
                  web homepage.
                </li>
              </ul>
            </section>
          </article>
        )}
      </main>
    </div>
  );
};
