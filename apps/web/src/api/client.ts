export interface WebDomainTopic {
  slug: string;
  name: string;
  description?: string;
}

export interface WebDomainSummary {
  slug: string;
  name: string;
  shortName: string;
  tagline: string;
  accentHex: string;
  secondaryHex: string;
  questionCount: number;
  lessonCount: number;
  topics: WebDomainTopic[];
}

export interface WebProposedTopic {
  order: number;
  slug: string;
  name: string;
  level: 1 | 2 | 3 | 4 | 5;
  description: string;
}

export interface WebDomainProposal {
  id: string;
  proposedName: string;
  suggestedSlug: string;
  tagline: string;
  targetRole: string;
  rationale: string;
  accentHex: string;
  secondaryHex: string;
  iconName: string;
  proposedByName: string;
  upvotes: number;
  status: 'pending' | 'refining' | 'generating' | 'published' | 'rejected';
  refinedCurriculum: WebProposedTopic[];
  sttGlossary: string[];
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebGenerationJob {
  id: string;
  proposalId: string;
  domainSlug: string;
  domainName: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  stage: string;
  progressPct: number;
  lessonsGenerated: number;
  questionsGenerated: number;
  logs: Array<{ ts: string; level: 'info' | 'warn' | 'error' | 'success'; message: string }>;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface AdminOverviewPayload {
  stats: {
    totalUsers: number;
    proUsers: number;
    totalDomains: number;
    totalLessons: number;
    totalQuestions: number;
    totalAttempts: number;
    avgScore: number;
    avgCommunicationScore: number | null;
    pendingProposals: number;
    publishedProposals: number;
    activeJobs: number;
  };
  domains: Array<{
    slug: string;
    name: string;
    shortName: string;
    accentHex: string;
    topicCount: number;
    lessonCount: number;
    questionCount: number;
  }>;
  system: {
    contentSource: string;
    gradingProvider: string;
    supabaseEnabled: boolean;
    groqEnabled: boolean;
    geminiEnabled: boolean;
    openaiEnabled: boolean;
  };
}

export interface AdminCatalogPayload {
  lessons: Array<{
    id: string;
    domainSlug: string;
    level: number;
    order: number;
    title: string;
    diagramKind: string;
    howToRead: string;
    productionTrap: string;
  }>;
  questions: Array<{
    id: string;
    domainSlug: string;
    topicName: string;
    level: number;
    title: string;
    diagramKind: string;
    passingThreshold: number;
    claimCount: number;
    redFlagCount: number;
  }>;
}

export interface AdminUserRow {
  id: string;
  email: string | null;
  displayName: string;
  targetRole: string;
  subscriptionTier: 'free' | 'pro' | 'team';
  unlockedMaxLevel: 1 | 2 | 3 | 4 | 5;
  bonusPoints: number;
  totalXp: number;
  accountLevel: number;
  currentStreakDays: number;
  inviteCount: number;
  completedLessonsCount: number;
  attemptsCount: number;
  avgScore: number;
  isGuest: boolean;
  updatedAt: string;
}

export interface AdminGraderLabPayload {
  question: { id: string; title: string; domainSlug: string; level: number };
  result: {
    score: number;
    rank: string;
    passed: boolean;
    claimGrades: Array<{ label: string; verdict: string; pointsAwarded: number; maxPoints: number; reasoning: string }>;
    triggeredRedFlags: Array<{ label: string; penalty: number }>;
    deltaTo100: string[];
    gradingMeta: {
      provider: string;
      model: string;
      latencyMs: number;
      guardrailsApplied?: string[];
      strictnessRationale?: string;
    };
    communicationAssessment: {
      overallScore: number;
      clarityLevel: string;
      dimensions: {
        articulationClarity: number;
        grammarAndStyle: number;
        fluencyAndPacing: number;
        structureAndCohesion: number;
        executiveConfidence: number;
      };
      suspectedArticulationSlips: Array<{ spoken: string; intended: string; note: string }>;
      fillerCount: number;
      fillerRatePct: number;
      hesitationCount: number;
      wpm: number;
      summaryFeedback: string;
      coachingTips: string[];
    };
  };
}

const DEFAULT_API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
  'https://vivavoce-api.vercel.app';

export function getApiBase(): string {
  try {
    const saved = localStorage.getItem('vivavo_api_base');
    if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
  } catch {
    // ignore storage errors
  }
  return DEFAULT_API_BASE;
}

export function setApiBase(url: string): void {
  try {
    localStorage.setItem('vivavo_api_base', url.trim().replace(/\/+$/, ''));
  } catch {
    // ignore
  }
}

export function getAdminToken(): string | null {
  try {
    return localStorage.getItem('vivavo_admin_token');
  } catch {
    return null;
  }
}

export function setAdminToken(token: string | null): void {
  try {
    if (token) localStorage.setItem('vivavo_admin_token', token);
    else localStorage.removeItem('vivavo_admin_token');
  } catch {
    // ignore
  }
}

async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; admin?: boolean } = {}
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.admin) {
    const token = getAdminToken();
    if (token) headers['x-admin-token'] = token;
  }

  const res = await fetch(`${getApiBase()}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string' ? data.error : `API error (${res.status})`
    );
  }
  return data as T;
}

export const webApi = {
  async listDomains(q?: string): Promise<WebDomainSummary[]> {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    const data = await apiFetch<{ domains: WebDomainSummary[] }>(`/api/domains${qs}`);
    return data.domains ?? [];
  },

  async listProposals(): Promise<WebDomainProposal[]> {
    const data = await apiFetch<{ proposals: WebDomainProposal[] }>('/api/domain-proposals');
    return data.proposals ?? [];
  },

  async createProposal(payload: {
    proposedName: string;
    targetRole?: string;
    rationale?: string;
  }): Promise<WebDomainProposal> {
    const data = await apiFetch<{ proposal: WebDomainProposal }>('/api/domain-proposals', {
      method: 'POST',
      body: payload,
    });
    return data.proposal;
  },

  async upvoteProposal(id: string): Promise<WebDomainProposal> {
    const data = await apiFetch<{ proposal: WebDomainProposal }>(
      `/api/domain-proposals/${encodeURIComponent(id)}/upvote`,
      { method: 'POST' }
    );
    return data.proposal;
  },

  // Admin Portal APIs
  async adminLogin(payload: { email?: string; password?: string; apiKey?: string }) {
    return apiFetch<{
      ok: boolean;
      token: string;
      admin: { email: string; role: string };
    }>('/api/admin/login', { method: 'POST', body: payload });
  },

  async adminOverview(): Promise<AdminOverviewPayload> {
    return apiFetch<AdminOverviewPayload>('/api/admin/overview', { admin: true });
  },

  async adminReloadCatalog() {
    return apiFetch<{ ok: boolean; stats: { domains: number; lessons: number; questions: number } }>(
      '/api/admin/reload-catalog',
      { method: 'POST', admin: true }
    );
  },

  async adminProposals(): Promise<WebDomainProposal[]> {
    const data = await apiFetch<{ proposals: WebDomainProposal[] }>('/api/admin/proposals', {
      admin: true,
    });
    return data.proposals ?? [];
  },

  async adminUpdateProposal(id: string, patch: Partial<WebDomainProposal>): Promise<WebDomainProposal> {
    const data = await apiFetch<{ proposal: WebDomainProposal }>(
      `/api/admin/proposals/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: patch, admin: true }
    );
    return data.proposal;
  },

  async adminAutoDraftProposal(id: string): Promise<{ proposal: WebDomainProposal; draftSource: string }> {
    return apiFetch<{ proposal: WebDomainProposal; draftSource: string }>(
      `/api/admin/proposals/${encodeURIComponent(id)}/auto-draft`,
      { method: 'POST', admin: true }
    );
  },

  async adminLaunchGeneration(
    id: string,
    opts?: { targetLessons?: number; targetQuestions?: number }
  ): Promise<WebGenerationJob> {
    const data = await apiFetch<{ job: WebGenerationJob }>(
      `/api/admin/proposals/${encodeURIComponent(id)}/generate`,
      { method: 'POST', body: opts ?? { targetLessons: 15, targetQuestions: 10 }, admin: true }
    );
    return data.job;
  },

  async adminListJobs(): Promise<WebGenerationJob[]> {
    const data = await apiFetch<{ jobs: WebGenerationJob[] }>('/api/admin/generation-jobs', {
      admin: true,
    });
    return data.jobs ?? [];
  },

  async adminGetJob(id: string): Promise<WebGenerationJob> {
    const data = await apiFetch<{ job: WebGenerationJob }>(
      `/api/admin/generation-jobs/${encodeURIComponent(id)}`,
      { admin: true }
    );
    return data.job;
  },

  async adminCatalog(domain?: string, q?: string): Promise<AdminCatalogPayload> {
    const params = new URLSearchParams();
    if (domain) params.set('domain', domain);
    if (q) params.set('q', q);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiFetch<AdminCatalogPayload>(`/api/admin/catalog${qs}`, { admin: true });
  },

  async adminDeleteLesson(id: string) {
    return apiFetch<{ ok: boolean; deletedId: string }>(
      `/api/admin/lessons/${encodeURIComponent(id)}`,
      { method: 'DELETE', admin: true }
    );
  },

  async adminUsers(): Promise<AdminUserRow[]> {
    const data = await apiFetch<{ users: AdminUserRow[] }>('/api/admin/users', { admin: true });
    return data.users ?? [];
  },

  async adminPatchUserBilling(
    userId: string,
    patch: { tier?: 'free' | 'pro' | 'team'; unlockedMaxLevel?: 1 | 2 | 3 | 4 | 5; addBonusPoints?: number }
  ) {
    return apiFetch<{ user: AdminUserRow }>(
      `/api/admin/users/${encodeURIComponent(userId)}/billing`,
      { method: 'PATCH', body: patch, admin: true }
    );
  },

  async adminGraderLab(payload: {
    questionId: string;
    transcript: string;
    durationSec: number;
    usedHint?: boolean;
    withinTimebox?: boolean;
  }): Promise<AdminGraderLabPayload> {
    return apiFetch<AdminGraderLabPayload>('/api/admin/grader-lab', {
      method: 'POST',
      body: payload,
      admin: true,
    });
  },
};
