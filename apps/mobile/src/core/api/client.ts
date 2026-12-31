import type {
  BillingAndReferralStatus,
  DifficultyLevel,
  DomainDefinition,
  DomainProgressSummary,
  DomainProposal,
  DomainSlug,
  EloTier,
  EphemeralGradeResult,
  GradeRequest,
  LessonCard,
  PublicQuestionCard,
  SubscriptionTier,
  UserAnalyticsPayload,
} from '@vivavo/shared';
import { usePreferencesStore } from '../stores/preferencesStore';

export interface UserProfile {
  id: string;
  displayName: string;
  email: string | null;
  targetRole: string;
  targetDomains: string[];
  targetInterviewDate: string | null;
  dailyGoalMinutes: number;
  isGuest: boolean;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
  provider?: string;
}

export interface OtpRequestResponse {
  ok: true;
  email: string;
  expiresInSec: number;
  delivery: 'resend' | 'dev-fallback';
  devOtpCode?: string;
}

export interface OtpVerifyResponse extends AuthResponse {
  isNewUser: boolean;
  referralAwarded: boolean;
}

export type UpdateProfilePatch = Partial<
  Pick<
    UserProfile,
    'displayName' | 'email' | 'targetRole' | 'targetDomains' | 'targetInterviewDate' | 'dailyGoalMinutes'
  >
>;

export interface DomainCatalogItem extends DomainDefinition {
  questionCount: number;
  levelCounts?: Record<DifficultyLevel, number>;
  progress: DomainProgressSummary;
  attemptedCount?: number;
  masteredCount?: number;
  readinessScore?: number;
  elo?: number;
  tier?: EloTier;
  lessonCompleted?: boolean;
  lessonCount?: number;
}

export interface DomainLessonsResponse {
  domain: DomainDefinition;
  lessons: LessonCard[];
  lessonCompleted: boolean;
}

export interface DeckResponse {
  domain?: DomainDefinition;
  domainSlug?: string;
  level?: DifficultyLevel | null;
  totalCount?: number;
  mode?: string;
  date?: string;
  title?: string;
  subtitle?: string;
  dueCount?: number;
  questions: PublicQuestionCard[];
}

export interface TranscribeResponse {
  available: boolean;
  transcript: string;
  reason?: string;
  durationSec?: number | null;
  language?: string;
  provider?: string;
  model?: string;
  latencyMs?: number;
  glossaryApplied?: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  targetRole?: string;
  tier: EloTier;
  elo: number;
  weeklyXp: number;
  sRankCount: number;
  isCurrentUser?: boolean;
}

export interface MockInterviewTrack {
  id: string;
  title: string;
  levelLabel: string;
  durationMinutes: number;
  domains: string[];
  questionIds: string[];
  description: string;
}

export interface LeaderboardResponse {
  leagueName: string;
  weekEndsAt?: string;
  standings: LeaderboardEntry[];
  /** Alias for `standings` for convenience across UI consumers */
  entries: LeaderboardEntry[];
  mockInterviewTracks: MockInterviewTrack[];
  currentUserRank?: number | null;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let authTokenGetter: () => string | null = () => null;

export function setAuthTokenGetter(getter: () => string | null): void {
  authTokenGetter = getter;
}

function getBaseUrl(): string {
  const configured = usePreferencesStore.getState().apiBaseUrl;
  return (configured || 'https://vivavoce-api.vercel.app').replace(/\/+$/, '');
}

async function request<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    formData?: FormData;
    timeoutMs?: number;
    tokenOverride?: string | null;
  } = {}
): Promise<T> {
  const { method = 'GET', body, formData, timeoutMs = 20000, tokenOverride } = options;
  const baseUrl = getBaseUrl();
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  const token = tokenOverride !== undefined ? tokenOverride : authTokenGetter();

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let fetchBody: BodyInit | undefined;
  if (formData) {
    fetchBody = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchBody = JSON.stringify(body);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: fetchBody,
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsed: unknown = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = rawText;
      }
    }

    if (!response.ok) {
      const errObj =
        parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
      const msg =
        (typeof errObj?.message === 'string' && errObj.message) ||
        (typeof errObj?.error === 'string' && errObj.error) ||
        `Request failed with status ${response.status}`;
      const code = typeof errObj?.code === 'string' ? errObj.code : undefined;
      throw new ApiError(msg, response.status, code, parsed);
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('Request timed out. Check your connection and API URL.', 408, 'TIMEOUT');
    }
    throw new ApiError(
      err instanceof Error ? err.message : 'Network error',
      0,
      'NETWORK_ERROR',
      err
    );
  } finally {
    clearTimeout(timer);
  }
}

function normalizeUser(payload: unknown): UserProfile {
  const raw =
    payload && typeof payload === 'object' && 'user' in payload
      ? (payload as { user: UserProfile }).user
      : (payload as UserProfile);
  return raw;
}

function normalizeDeck(
  payload: unknown,
  fallbackMeta?: { domainSlug?: string; mode?: string }
): DeckResponse {
  if (Array.isArray(payload)) {
    return {
      ...fallbackMeta,
      totalCount: payload.length,
      questions: payload as PublicQuestionCard[],
    };
  }
  const obj = (payload ?? {}) as Record<string, unknown>;
  const questions = (obj.questions ?? obj.cards ?? obj.deck ?? []) as PublicQuestionCard[];
  return {
    domain: obj.domain as DomainDefinition | undefined,
    domainSlug:
      typeof obj.domainSlug === 'string'
        ? obj.domainSlug
        : ((obj.domain as DomainDefinition | undefined)?.slug ?? fallbackMeta?.domainSlug),
    level: (obj.level as DifficultyLevel | null | undefined) ?? null,
    totalCount: typeof obj.totalCount === 'number' ? obj.totalCount : questions.length,
    mode: typeof obj.mode === 'string' ? obj.mode : fallbackMeta?.mode,
    date: typeof obj.date === 'string' ? obj.date : undefined,
    title: typeof obj.title === 'string' ? obj.title : undefined,
    subtitle: typeof obj.subtitle === 'string' ? obj.subtitle : undefined,
    dueCount: typeof obj.dueCount === 'number' ? obj.dueCount : undefined,
    questions,
  };
}

export const apiClient = {
  async loginGuest(displayName?: string): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/guest', {
      method: 'POST',
      body: displayName ? { displayName } : {},
      tokenOverride: null,
    });
  },

  async loginEmail(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: { email: email.trim().toLowerCase(), password },
      tokenOverride: null,
    });
  },

  async requestSignupOtp(payload: {
    displayName: string;
    email: string;
    password: string;
    referralCode?: string;
  }): Promise<OtpRequestResponse> {
    return request<OtpRequestResponse>('/api/auth/signup/request-otp', {
      method: 'POST',
      body: {
        displayName: payload.displayName.trim(),
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
        ...(payload.referralCode?.trim() ? { referralCode: payload.referralCode.trim() } : {}),
      },
      tokenOverride: null,
    });
  },

  async verifySignupOtp(email: string, code: string): Promise<OtpVerifyResponse> {
    return request<OtpVerifyResponse>('/api/auth/signup/verify-otp', {
      method: 'POST',
      body: { email: email.trim().toLowerCase(), code: code.trim() },
      tokenOverride: null,
    });
  },

  async requestLoginOtp(email: string): Promise<OtpRequestResponse> {
    return request<OtpRequestResponse>('/api/auth/otp/request', {
      method: 'POST',
      body: { email: email.trim().toLowerCase() },
      tokenOverride: null,
    });
  },

  async verifyLoginOtp(email: string, code: string): Promise<OtpVerifyResponse> {
    return request<OtpVerifyResponse>('/api/auth/otp/verify', {
      method: 'POST',
      body: { email: email.trim().toLowerCase(), code: code.trim() },
      tokenOverride: null,
    });
  },

  async getMe(): Promise<UserProfile> {
    const res = await request<unknown>('/api/me');
    return normalizeUser(res);
  },

  async updateMe(patch: UpdateProfilePatch): Promise<UserProfile> {
    const res = await request<unknown>('/api/me', {
      method: 'PATCH',
      body: patch,
    });
    return normalizeUser(res);
  },

  async deleteMe(): Promise<{ deleted: boolean }> {
    const res = await request<Record<string, unknown> | null>('/api/me', {
      method: 'DELETE',
    });
    return { deleted: Boolean(res?.deleted ?? res?.ok ?? true) };
  },

  async getDomains(query?: string): Promise<DomainCatalogItem[]> {
    const qs = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    const res = await request<unknown>(`/api/domains${qs}`);
    const rawList = Array.isArray(res)
      ? res
      : (((res as Record<string, unknown> | null)?.domains ?? []) as unknown[]);

    return (rawList as DomainCatalogItem[]).map((item) => ({
      ...item,
      attemptedCount: item.attemptedCount ?? item.progress?.attemptedCount,
      masteredCount: item.masteredCount ?? item.progress?.masteredCount,
      readinessScore: item.readinessScore ?? item.progress?.readinessScore,
      elo: item.elo ?? item.progress?.elo,
      tier: item.tier ?? item.progress?.tier,
    }));
  },

  async getDomainProposals(): Promise<DomainProposal[]> {
    const res = await request<{ proposals?: DomainProposal[] }>('/api/domain-proposals');
    return Array.isArray(res?.proposals) ? res.proposals : [];
  },

  async createDomainProposal(payload: {
    proposedName: string;
    targetRole?: string;
    rationale?: string;
  }): Promise<DomainProposal> {
    const res = await request<{ proposal: DomainProposal }>('/api/domain-proposals', {
      method: 'POST',
      body: payload,
    });
    return res.proposal;
  },

  async upvoteDomainProposal(proposalId: string): Promise<DomainProposal> {
    const res = await request<{ proposal: DomainProposal }>(
      `/api/domain-proposals/${encodeURIComponent(proposalId)}/upvote`,
      { method: 'POST' }
    );
    return res.proposal;
  },

  async getDomainLessons(domainSlug: string): Promise<DomainLessonsResponse> {
    const res = await request<Record<string, unknown>>(
      `/api/domains/${encodeURIComponent(domainSlug)}/lessons`
    );
    const lessons = (res?.lessons ?? []) as LessonCard[];
    return {
      domain: res?.domain as DomainDefinition,
      lessons,
      lessonCompleted: Boolean(res?.lessonCompleted),
    };
  },

  async completeDomainLesson(
    domainSlug: string
  ): Promise<{ domainSlug: string; lessonCompleted: boolean }> {
    const res = await request<Record<string, unknown>>(
      `/api/domains/${encodeURIComponent(domainSlug)}/lessons/complete`,
      {
        method: 'POST',
      }
    );
    return {
      domainSlug:
        typeof res?.domainSlug === 'string' ? res.domainSlug : domainSlug,
      lessonCompleted: Boolean(res?.lessonCompleted ?? true),
    };
  },

  async getDomainDeck(
    slug: DomainSlug,
    level?: DifficultyLevel,
    questionId?: string
  ): Promise<DeckResponse> {
    const params = new URLSearchParams();
    if (level) {
      params.set('level', String(level));
    }
    if (questionId) {
      params.set('questionId', questionId);
    }
    const queryStr = params.toString();
    const qs = queryStr ? `?${queryStr}` : '';
    const res = await request<unknown>(`/api/domains/${encodeURIComponent(slug)}/deck${qs}`);
    return normalizeDeck(res, { domainSlug: slug, mode: 'practice' });
  },

  async getDailySprint(): Promise<DeckResponse> {
    const res = await request<unknown>('/api/daily-sprint');
    return normalizeDeck(res, { mode: 'daily-sprint' });
  },

  async getWeaknessDrill(limit?: number): Promise<DeckResponse> {
    const qs = limit ? `?limit=${encodeURIComponent(String(limit))}` : '';
    const res = await request<unknown>(`/api/weakness-drill${qs}`);
    return normalizeDeck(res, { mode: 'weakness-drill' });
  },

  async transcribeAudio(uri: string, domainSlug: DomainSlug): Promise<TranscribeResponse> {
    const normalizedUri = uri.startsWith('/') ? `file://${uri}` : uri;
    const filename = normalizedUri.split('/').pop() || 'recording.m4a';
    const ext = filename.split('.').pop()?.toLowerCase();
    const mimeType =
      ext === 'wav'
        ? 'audio/wav'
        : ext === 'webm'
          ? 'audio/webm'
          : ext === 'mp3'
            ? 'audio/mpeg'
            : 'audio/m4a';

    const readLocalFileAsBase64 = (fileUri: string): Promise<string> =>
      new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.onerror = () => reject(new Error('Could not read recorded audio file.'));
        xhr.onload = () => {
          const blob = xhr.response as Blob | null;
          if (!blob) {
            reject(new Error('Recorded audio file was empty.'));
            return;
          }
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('Failed to encode audio recording.'));
          reader.onloadend = () => {
            const dataUrl = typeof reader.result === 'string' ? reader.result : '';
            const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] ?? '' : dataUrl;
            if (!b64) {
              reject(new Error('Encoded audio payload was empty.'));
              return;
            }
            resolve(b64);
          };
          reader.readAsDataURL(blob);
        };
        xhr.responseType = 'blob';
        xhr.open('GET', fileUri, true);
        xhr.send(null);
      });

    const endpoint = `/api/stt/transcribe?domainSlug=${encodeURIComponent(domainSlug)}`;
    let res: Record<string, unknown>;

    try {
      const formData = new FormData();
      formData.append('file', {
        uri: normalizedUri,
        name: filename,
        type: mimeType,
      } as unknown as Blob);
      formData.append('domainSlug', domainSlug);

      res = await request<Record<string, unknown>>(endpoint, {
        method: 'POST',
        formData,
        timeoutMs: 30000,
      });
    } catch (multipartErr) {
      // React Native Fabric/Bridgeless can fail FormData file URI uploads; fall back
      // automatically to base64 JSON upload over standard fetch.
      if (multipartErr instanceof ApiError && multipartErr.status !== 0) {
        throw multipartErr;
      }
      const audioBase64 = await readLocalFileAsBase64(normalizedUri);
      res = await request<Record<string, unknown>>(endpoint, {
        method: 'POST',
        body: {
          audioBase64,
          filename,
          mimeType,
          domainSlug,
        },
        timeoutMs: 30000,
      });
    }

    const available = res.available !== false;
    return {
      available,
      transcript: typeof res.transcript === 'string' ? res.transcript : '',
      reason: typeof res.reason === 'string' ? res.reason : undefined,
      durationSec: typeof res.durationSec === 'number' ? res.durationSec : null,
      language: typeof res.language === 'string' ? res.language : 'en',
      provider: typeof res.provider === 'string' ? res.provider : undefined,
      model: typeof res.model === 'string' ? res.model : undefined,
      latencyMs: typeof res.latencyMs === 'number' ? res.latencyMs : undefined,
      glossaryApplied:
        typeof res.glossaryApplied === 'boolean' ? res.glossaryApplied : undefined,
    };
  },

  async gradeAttempt(payload: GradeRequest): Promise<EphemeralGradeResult> {
    return request<EphemeralGradeResult>('/api/attempts/grade', {
      method: 'POST',
      body: payload,
      timeoutMs: 35000,
    });
  },

  async getAnalytics(): Promise<UserAnalyticsPayload> {
    return request<UserAnalyticsPayload>('/api/analytics');
  },

  async getLeaderboard(): Promise<LeaderboardResponse> {
    const res = await request<Record<string, unknown>>('/api/arena/leaderboard');
    const standings = (res?.standings ?? res?.entries ?? []) as LeaderboardEntry[];
    const currentUser = standings.find((s) => s.isCurrentUser);
    return {
      leagueName:
        typeof res?.leagueName === 'string' ? res.leagueName : 'Bar-Raiser League',
      weekEndsAt: typeof res?.weekEndsAt === 'string' ? res.weekEndsAt : undefined,
      standings,
      entries: standings,
      mockInterviewTracks: (res?.mockInterviewTracks ?? []) as MockInterviewTrack[],
      currentUserRank:
        typeof res?.currentUserRank === 'number'
          ? res.currentUserRank
          : (currentUser?.rank ?? null),
    };
  },

  async getBillingStatus(): Promise<BillingAndReferralStatus> {
    return request<BillingAndReferralStatus>('/api/billing/status');
  },

  async sendReferralInvite(
    inviteeEmail?: string
  ): Promise<{ awardedPoints: number; billing: BillingAndReferralStatus }> {
    return request<{ awardedPoints: number; billing: BillingAndReferralStatus }>(
      '/api/referrals/invite',
      {
        method: 'POST',
        body: inviteeEmail ? { inviteeEmail: inviteeEmail.trim() } : {},
      }
    );
  },

  async redeemReferralCode(
    code: string
  ): Promise<{ awardedPoints: number; billing: BillingAndReferralStatus }> {
    return request<{ awardedPoints: number; billing: BillingAndReferralStatus }>(
      '/api/referrals/redeem',
      {
        method: 'POST',
        body: { code: code.trim().toUpperCase() },
      }
    );
  },

  async unlockLevelWithPoints(): Promise<{
    unlockedLevel: DifficultyLevel;
    billing: BillingAndReferralStatus;
  }> {
    return request<{
      unlockedLevel: DifficultyLevel;
      billing: BillingAndReferralStatus;
    }>('/api/billing/unlock-level', {
      method: 'POST',
      body: {},
    });
  },

  async upgradePlan(
    tier: SubscriptionTier
  ): Promise<{ billing: BillingAndReferralStatus }> {
    return request<{ billing: BillingAndReferralStatus }>('/api/billing/upgrade', {
      method: 'POST',
      body: { tier },
    });
  },
};
