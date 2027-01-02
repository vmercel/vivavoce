import {
  ALL_LESSONS,
  ALL_QUESTIONS,
  DOMAIN_DISPLAY_ORDER,
  DOMAINS,
  getRecommendedLessonForQuestion as getBundledRecommendedLesson,
} from '@vivavo/content-sdk';
import type {
  DiagramSpec,
  DifficultyLevel,
  DomainDefinition,
  LessonCard,
  LessonCheckpoint,
  LessonStorySlide,
  ModelAnswer,
  MotionSceneSpec,
  QuestionRubric,
  ServerQuestion,
} from '@vivavo/shared';

interface SupabaseDomainRow {
  slug: string;
  name: string;
  short_name: string;
  tagline: string;
  accent_hex: string;
  secondary_hex: string;
  icon_name: string;
  stt_glossary: string[] | null;
}

interface SupabaseTopicRow {
  domain_slug: string;
  slug: string;
  name: string;
  description: string;
  sort_order: number;
}

interface SupabaseLessonRow {
  id: string;
  domain_slug: string;
  sort_order: number;
  level?: number | null;
  module_name?: string | null;
  kicker: string;
  title: string;
  fact_summary: string;
  how_to_read?: string | null;
  action_step?: string | null;
  key_takeaways: string[] | null;
  production_trap: string;
  diagram_spec_json: DiagramSpec;
  story_slides_json?: LessonStorySlide[] | null;
  motion_scene_json?: MotionSceneSpec | null;
  checkpoint_json?: LessonCheckpoint | null;
  read_time_sec: number;
}

interface SupabaseQuestionRow {
  id: string;
  domain_slug: string;
  topic_slug: string;
  topic_name: string;
  level: number;
  title: string;
  prompt: string;
  constraints: string[] | null;
  time_limit_sec: number;
  hint: string;
  diagram_spec_json: DiagramSpec;
  follow_up_prompt: string | null;
  recommended_lesson_id: string | null;
}

interface SupabaseSolutionRow {
  question_id: string;
  rubric_json: QuestionRubric;
  model_answer_json: ModelAnswer;
}

/**
 * Real Supabase PostgreSQL-First Catalog Loader with automatic PostgREST pagination (>1,000 rows).
 * Serves domains, topics, lessons, questions, and RLS-protected solutions directly from Postgres,
 * falling back to bundled @vivavo/content-sdk strictly in offline/Vitest mode.
 */
export class SupabaseContentCatalog {
  private readonly supabaseUrl?: string;
  private readonly serviceRoleKey?: string;
  private domains: DomainDefinition[] = DOMAINS;
  private lessons: LessonCard[] = ALL_LESSONS;
  private questions: ServerQuestion[] = ALL_QUESTIONS;
  private recommendedLessonMap = new Map<string, string>();
  private domainBySlug = new Map<string, DomainDefinition>();
  private questionById = new Map<string, ServerQuestion>();
  private lessonById = new Map<string, LessonCard>();
  private source: 'supabase-postgres' | 'bundled-fallback' = 'bundled-fallback';
  private lastLoadedAt = 0;

  constructor(supabaseUrl?: string, serviceRoleKey?: string) {
    this.supabaseUrl = supabaseUrl;
    this.serviceRoleKey = serviceRoleKey;
    this.rebuildIndexes();
  }

  private rebuildIndexes(): void {
    this.domainBySlug = new Map(this.domains.map((d) => [d.slug, d]));
    this.questionById = new Map(this.questions.map((q) => [q.id, q]));
    this.lessonById = new Map(this.lessons.map((l) => [l.id, l]));
  }

  private async fetchAllRows<T>(table: string, query = 'select=*'): Promise<T[]> {
    if (!this.supabaseUrl || !this.serviceRoleKey) return [];
    const pageSize = 1000;
    const all: T[] = [];
    let offset = 0;

    while (true) {
      const res = await fetch(`${this.supabaseUrl}/rest/v1/${table}?${query}`, {
        headers: {
          apikey: this.serviceRoleKey,
          Authorization: `Bearer ${this.serviceRoleKey}`,
          Range: `${offset}-${offset + pageSize - 1}`,
          'Range-Unit': 'items',
        },
        signal: AbortSignal.timeout(15_000),
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Supabase fetch ${table} failed (${res.status}): ${body.slice(0, 200)}`);
      }

      const batch = (await res.json()) as T[];
      all.push(...batch);
      if (batch.length < pageSize) break;
      offset += pageSize;
    }

    return all;
  }

  public async reloadFromSupabase(): Promise<{
    source: 'supabase-postgres' | 'bundled-fallback';
    domains: number;
    lessons: number;
    questions: number;
  }> {
    if (!this.supabaseUrl || !this.serviceRoleKey) {
      this.source = 'bundled-fallback';
      return {
        source: this.source,
        domains: this.domains.length,
        lessons: this.lessons.length,
        questions: this.questions.length,
      };
    }

    try {
      const [domainRows, topicRows, lessonRows, questionRows, solutionRows] =
        await Promise.all([
          this.fetchAllRows<SupabaseDomainRow>('domains', 'select=*&order=slug.asc'),
          this.fetchAllRows<SupabaseTopicRow>('topics', 'select=*&order=sort_order.asc'),
          this.fetchAllRows<SupabaseLessonRow>('lessons', 'select=*&order=sort_order.asc'),
          this.fetchAllRows<SupabaseQuestionRow>('questions', 'select=*&order=level.asc,id.asc'),
          this.fetchAllRows<SupabaseSolutionRow>('question_solutions', 'select=*'),
        ]);

      if (domainRows.length === 0 || questionRows.length === 0) {
        return {
          source: this.source,
          domains: this.domains.length,
          lessons: this.lessons.length,
          questions: this.questions.length,
        };
      }

      const topicsByDomain = new Map<string, DomainDefinition['topics']>();
      for (const t of topicRows) {
        const list = topicsByDomain.get(t.domain_slug) ?? [];
        list.push({ slug: t.slug, name: t.name, description: t.description });
        topicsByDomain.set(t.domain_slug, list);
      }

      const loadedDomains: DomainDefinition[] = domainRows.map((d) => ({
        slug: d.slug,
        name: d.name,
        shortName: d.short_name,
        tagline: d.tagline,
        accentHex: d.accent_hex,
        secondaryHex: d.secondary_hex,
        iconName: d.icon_name,
        sttGlossary: d.stt_glossary ?? [],
        topics: topicsByDomain.get(d.slug) ?? [],
      }));

      const loadedLessons: LessonCard[] = lessonRows.map((l) => {
        const inferredLevel = Math.min(5, Math.max(1, Math.ceil(l.sort_order / 10)));
        const resolvedLevel =
          typeof l.level === 'number' && l.level >= 1 && l.level <= 5
            ? (l.level as DifficultyLevel)
            : (inferredLevel as DifficultyLevel);
        return {
          id: l.id,
          domainSlug: l.domain_slug,
          order: l.sort_order,
          level: resolvedLevel,
          ...(l.module_name ? { moduleName: l.module_name } : {}),
          kicker: l.kicker,
          title: l.title,
          factSummary: l.fact_summary,
          ...(l.how_to_read ? { howToRead: l.how_to_read } : {}),
          ...(l.action_step ? { actionStep: l.action_step } : {}),
          keyTakeaways: l.key_takeaways ?? [],
          productionTrap: l.production_trap,
          diagram: l.diagram_spec_json,
          ...(Array.isArray(l.story_slides_json) && l.story_slides_json.length >= 3
            ? { storySlides: l.story_slides_json }
            : {}),
          ...(l.motion_scene_json && Array.isArray(l.motion_scene_json.beats) && l.motion_scene_json.beats.length >= 3
            ? { motionScene: l.motion_scene_json }
            : {}),
          ...(l.checkpoint_json ? { checkpoint: l.checkpoint_json } : {}),
          readTimeSec: l.read_time_sec || 25,
        };
      });

      const solutionByQId = new Map(solutionRows.map((s) => [s.question_id, s]));
      const loadedQuestions: ServerQuestion[] = [];
      const recMap = new Map<string, string>();

      for (const q of questionRows) {
        const sol = solutionByQId.get(q.id);
        if (!sol) continue;
        if (q.recommended_lesson_id) {
          recMap.set(q.id, q.recommended_lesson_id);
        }
        loadedQuestions.push({
          id: q.id,
          domainSlug: q.domain_slug,
          topicSlug: q.topic_slug,
          topicName: q.topic_name,
          level: Math.min(5, Math.max(1, q.level)) as DifficultyLevel,
          title: q.title,
          prompt: q.prompt,
          constraints: q.constraints ?? [],
          timeLimitSec: q.time_limit_sec,
          hint: q.hint,
          diagram: q.diagram_spec_json,
          rubric: sol.rubric_json,
          modelAnswer: sol.model_answer_json,
          followUpPrompt: q.follow_up_prompt ?? undefined,
        });
      }

      if (loadedQuestions.length > 0) {
        this.domains = loadedDomains;
        this.lessons = loadedLessons.length > 0 ? loadedLessons : ALL_LESSONS;
        this.questions = loadedQuestions;
        this.recommendedLessonMap = recMap;
        this.source = 'supabase-postgres';
        this.lastLoadedAt = Date.now();
        this.rebuildIndexes();
      }
    } catch (err) {
      console.warn('[SupabaseContentCatalog] reload failed, keeping cached catalog:', err);
    }

    return {
      source: this.source,
      domains: this.domains.length,
      lessons: this.lessons.length,
      questions: this.questions.length,
    };
  }

  public getSource(): 'supabase-postgres' | 'bundled-fallback' {
    return this.source;
  }

  public getLastLoadedAt(): number {
    return this.lastLoadedAt;
  }

  public getDomains(): DomainDefinition[] {
    return [...this.domains].sort((a, b) => {
      const idxA = DOMAIN_DISPLAY_ORDER.indexOf(a.slug);
      const idxB = DOMAIN_DISPLAY_ORDER.indexOf(b.slug);
      const rankA = idxA >= 0 ? idxA : 99;
      const rankB = idxB >= 0 ? idxB : 99;
      return rankA - rankB || a.name.localeCompare(b.name);
    });
  }

  public getDomainBySlug(slug: string): DomainDefinition | undefined {
    return this.domainBySlug.get(slug);
  }

  public getAllQuestions(): ServerQuestion[] {
    return this.questions;
  }

  public getQuestionById(id: string): ServerQuestion | undefined {
    return this.questionById.get(id);
  }

  public getQuestionsByDomain(
    domainSlug: string,
    level?: DifficultyLevel
  ): ServerQuestion[] {
    return this.questions.filter(
      (q) => q.domainSlug === domainSlug && (level === undefined || q.level === level)
    );
  }

  public getAllLessons(): LessonCard[] {
    return this.lessons;
  }

  public getLessonsByDomain(domainSlug: string): LessonCard[] {
    return this.lessons
      .filter((l) => l.domainSlug === domainSlug)
      .sort((a, b) => (a.level ?? 1) - (b.level ?? 1) || a.order - b.order);
  }

  public getRecommendedLessonForQuestion(
    questionId: string,
    domainSlug?: string
  ): LessonCard | undefined {
    const dbLessonId = this.recommendedLessonMap.get(questionId);
    if (dbLessonId) {
      const found = this.lessonById.get(dbLessonId);
      if (found) return found;
    }
    const bundled = getBundledRecommendedLesson(questionId, domainSlug);
    if (bundled) {
      return this.lessonById.get(bundled.id) ?? bundled;
    }
    if (domainSlug) {
      return this.getLessonsByDomain(domainSlug)[0];
    }
    return undefined;
  }
}
