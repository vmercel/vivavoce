import {
  CreateDomainProposalBodySchema,
  DifficultyLevelSchema,
  DomainProposalStatusSchema,
  ProposedTopicSchema,
  SubscriptionTierSchema,
} from '@vivavo/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  draftCurriculumForProposal,
  launchDomainGenerationJob,
} from '../admin/domainGenerator.js';
import { loadEnv } from '../config/env.js';
import { gradeAnswerStrict } from '../grading/strictGrader.js';
import type { VivavoRepository } from '../store/repository.js';

const AdminLoginBodySchema = z.object({
  email: z.string().email().optional(),
  password: z.string().min(1).optional(),
  apiKey: z.string().min(1).optional(),
});

const RefineProposalBodySchema = z.object({
  proposedName: z.string().min(2).max(80).optional(),
  suggestedSlug: z.string().min(2).max(40).optional(),
  tagline: z.string().max(220).optional(),
  targetRole: z.string().max(80).optional(),
  rationale: z.string().max(500).optional(),
  accentHex: z.string().max(12).optional(),
  secondaryHex: z.string().max(12).optional(),
  iconName: z.string().max(32).optional(),
  status: DomainProposalStatusSchema.optional(),
  refinedCurriculum: z.array(ProposedTopicSchema).optional(),
  sttGlossary: z.array(z.string()).optional(),
  adminNotes: z.string().max(800).optional(),
});

const LaunchGenerationBodySchema = z
  .object({
    targetLessons: z.number().int().min(5).max(15).optional(),
    targetQuestions: z.number().int().min(5).max(15).optional(),
  })
  .optional();

const AdminBillingPatchSchema = z.object({
  tier: SubscriptionTierSchema.optional(),
  unlockedMaxLevel: DifficultyLevelSchema.optional(),
  addBonusPoints: z.number().int().min(-10000).max(50000).optional(),
});

const AdminGraderLabSchema = z.object({
  questionId: z.string().min(1),
  transcript: z.string().min(1).max(12000),
  durationSec: z.number().min(1).max(600).default(25),
  usedHint: z.boolean().default(false),
  withinTimebox: z.boolean().default(true),
});

function extractAdminToken(request: FastifyRequest): string | null {
  const explicit = request.headers['x-admin-token'];
  if (typeof explicit === 'string' && explicit.trim().length > 0) {
    return explicit.trim();
  }
  const auth = request.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

function requireAdminAuth(request: FastifyRequest, reply: FastifyReply): boolean {
  const env = loadEnv();
  const token = extractAdminToken(request);
  const validTokens = new Set([
    env.adminApiKey,
    `admin-session:${env.adminEmail}:${env.adminApiKey}`,
  ]);
  if (!token || !validTokens.has(token)) {
    void reply.status(401).send({
      error: 'Admin authentication required. Sign in at /admin to continue.',
      code: 'ADMIN_UNAUTHORIZED',
    });
    return false;
  }
  return true;
}

export async function registerAdminRoutes(
  app: FastifyInstance,
  repo: VivavoRepository
): Promise<void> {
  // =========================================================================
  // PUBLIC / LEARNER DOMAIN PROPOSAL ENDPOINTS (Mobile App + Web Landing)
  // =========================================================================

  app.get<{ Querystring: { status?: string } }>('/api/domain-proposals', async (request) => {
    const parsedStatus = request.query.status
      ? DomainProposalStatusSchema.safeParse(request.query.status)
      : null;
    const proposals = repo.listDomainProposals(
      parsedStatus?.success ? parsedStatus.data : undefined
    );
    return { proposals };
  });

  app.post('/api/domain-proposals', async (request, reply) => {
    const parsed = CreateDomainProposalBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Please enter a valid domain name (2-80 characters).',
        issues: parsed.error.issues,
      });
    }

    const authHeader = request.headers.authorization;
    const bearer =
      typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : null;
    const userId = repo.resolveUserIdFromToken(bearer, null);
    const user = repo.getUserProfile(userId);

    const proposal = repo.createDomainProposal({
      proposedName: parsed.data.proposedName,
      targetRole: parsed.data.targetRole,
      rationale: parsed.data.rationale,
      userId: user.id,
      userName: user.displayName,
    });

    return reply.status(201).send({ proposal });
  });

  app.post<{ Params: { id: string } }>('/api/domain-proposals/:id/upvote', async (request, reply) => {
    const updated = repo.upvoteDomainProposal(request.params.id);
    if (!updated) {
      return reply.status(404).send({ error: 'Domain proposal not found.' });
    }
    return { proposal: updated };
  });

  // =========================================================================
  // ADMIN AUTHENTICATION
  // =========================================================================

  app.post('/api/admin/login', async (request, reply) => {
    const parsed = AdminLoginBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid admin credentials payload.' });
    }
    const env = loadEnv();
    const { email, password, apiKey } = parsed.data;
    const matchesKey = Boolean(apiKey && apiKey === env.adminApiKey);
    const matchesPass = Boolean(
      email &&
        password &&
        email.trim().toLowerCase() === env.adminEmail.toLowerCase() &&
        password === env.adminPassword
    );

    if (!matchesKey && !matchesPass) {
      return reply.status(401).send({ error: 'Invalid admin email or password.' });
    }

    const adminToken = `admin-session:${env.adminEmail}:${env.adminApiKey}`;
    return {
      ok: true,
      token: adminToken,
      admin: {
        email: env.adminEmail,
        role: 'Principal Content & Platform Admin',
      },
    };
  });

  // =========================================================================
  // PROTECTED ADMIN PORTAL ENDPOINTS (/api/admin/*)
  // =========================================================================

  app.get('/api/admin/overview', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    const env = loadEnv();
    const stats = repo.getAdminOverviewStats();
    const domains = repo.catalog.getDomains().map((d) => ({
      slug: d.slug,
      name: d.name,
      shortName: d.shortName,
      accentHex: d.accentHex,
      topicCount: d.topics.length,
      lessonCount: repo.catalog.getLessonsByDomain(d.slug).length,
      questionCount: repo.catalog.getQuestionsByDomain(d.slug).length,
    }));

    return {
      stats,
      domains,
      system: {
        contentSource: repo.getContentSource(),
        gradingProvider: env.activeGradingProvider,
        supabaseEnabled: env.hasSupabase,
        groqEnabled: env.hasGroq,
        geminiEnabled: env.hasGemini,
        openaiEnabled: env.hasOpenAI,
      },
    };
  });

  app.get('/api/admin/proposals', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    return { proposals: repo.listDomainProposals() };
  });

  app.patch<{ Params: { id: string } }>('/api/admin/proposals/:id', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    const parsed = RefineProposalBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid proposal refinement payload.', issues: parsed.error.issues });
    }
    const updated = repo.updateDomainProposal(request.params.id, parsed.data);
    if (!updated) {
      return reply.status(404).send({ error: 'Proposal not found.' });
    }
    return { proposal: updated };
  });

  app.post<{ Params: { id: string } }>('/api/admin/proposals/:id/auto-draft', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    const proposal = repo.getDomainProposalById(request.params.id);
    if (!proposal) {
      return reply.status(404).send({ error: 'Proposal not found.' });
    }

    const drafted = await draftCurriculumForProposal(proposal);
    const updated = repo.updateDomainProposal(proposal.id, {
      tagline: drafted.tagline,
      accentHex: drafted.accentHex,
      secondaryHex: drafted.secondaryHex,
      sttGlossary: drafted.sttGlossary,
      refinedCurriculum: drafted.refinedCurriculum,
      status: 'refining',
    });

    return { proposal: updated, draftSource: drafted.source };
  });

  app.post<{ Params: { id: string } }>('/api/admin/proposals/:id/generate', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    const proposal = repo.getDomainProposalById(request.params.id);
    if (!proposal) {
      return reply.status(404).send({ error: 'Proposal not found.' });
    }

    const parsed = LaunchGenerationBodySchema.safeParse(request.body);
    const opts = parsed.success ? parsed.data ?? {} : {};
    const job = launchDomainGenerationJob(proposal, repo, opts);
    return reply.status(202).send({ job });
  });

  app.get('/api/admin/generation-jobs', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    return { jobs: repo.listGenerationJobs() };
  });

  app.get<{ Params: { id: string } }>('/api/admin/generation-jobs/:id', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    const job = repo.getGenerationJobById(request.params.id);
    if (!job) {
      return reply.status(404).send({ error: 'Generation job not found.' });
    }
    return { job };
  });

  app.get<{ Querystring: { domain?: string; q?: string } }>('/api/admin/catalog', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    const domainFilter = request.query.domain?.trim();
    const q = request.query.q?.trim().toLowerCase() ?? '';

    const lessons = repo.catalog
      .getAllLessons()
      .filter((l) => (!domainFilter || l.domainSlug === domainFilter))
      .filter(
        (l) =>
          !q ||
          l.title.toLowerCase().includes(q) ||
          l.id.toLowerCase().includes(q) ||
          l.diagram.kind.toLowerCase().includes(q)
      )
      .slice(0, 80)
      .map((l) => ({
        id: l.id,
        domainSlug: l.domainSlug,
        level: l.level ?? 1,
        order: l.order,
        title: l.title,
        diagramKind: l.diagram.kind,
        howToRead: l.howToRead ?? l.factSummary,
        productionTrap: l.productionTrap,
      }));

    const questions = repo.catalog
      .getAllQuestions()
      .filter((item) => (!domainFilter || item.domainSlug === domainFilter))
      .filter(
        (item) =>
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q) ||
          item.topicName.toLowerCase().includes(q)
      )
      .slice(0, 80)
      .map((item) => ({
        id: item.id,
        domainSlug: item.domainSlug,
        topicName: item.topicName,
        level: item.level,
        title: item.title,
        diagramKind: item.diagram.kind,
        passingThreshold: item.rubric.passingThreshold,
        claimCount: item.rubric.mustHaveClaims.length + item.rubric.depthBonuses.length,
        redFlagCount: item.rubric.redFlags.length,
      }));

    return { lessons, questions };
  });

  app.delete<{ Params: { id: string } }>('/api/admin/lessons/:id', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    const supabase = repo.getSupabaseClient();
    if (!supabase) {
      return reply.status(400).send({ error: 'Supabase service role is required to delete lessons.' });
    }
    const { error } = await supabase.from('lessons').delete().eq('id', request.params.id);
    if (error) {
      return reply.status(500).send({ error: error.message });
    }
    const stats = await repo.reloadCatalog();
    return { ok: true, deletedId: request.params.id, stats };
  });

  app.get('/api/admin/users', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    return { users: repo.listAllUsersForAdmin() };
  });

  app.patch<{ Params: { id: string } }>('/api/admin/users/:id/billing', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    const parsed = AdminBillingPatchSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid billing update payload.' });
    }
    const updated = repo.adminUpdateUserBilling(request.params.id, parsed.data);
    if (!updated) {
      return reply.status(404).send({ error: 'User not found.' });
    }
    return { user: updated };
  });

  app.post('/api/admin/grader-lab', async (request, reply) => {
    if (!requireAdminAuth(request, reply)) return;
    const parsed = AdminGraderLabSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid grader lab request.' });
    }
    const q = repo.catalog.getQuestionById(parsed.data.questionId);
    if (!q) {
      return reply.status(404).send({ error: `Unknown questionId: ${parsed.data.questionId}` });
    }
    const result = await gradeAnswerStrict(q, {
      questionId: q.id,
      transcript: parsed.data.transcript,
      durationSec: parsed.data.durationSec,
      usedHint: parsed.data.usedHint,
      withinTimebox: parsed.data.withinTimebox,
      mode: 'practice',
    });
    return { question: { id: q.id, title: q.title, domainSlug: q.domainSlug, level: q.level }, result };
  });
}
