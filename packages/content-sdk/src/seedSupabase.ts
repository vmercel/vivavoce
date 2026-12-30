import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_LESSONS,
  ALL_QUESTIONS,
  DOMAINS,
  getRecommendedLessonForQuestion,
} from './index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadApiEnv(): { url: string; serviceRoleKey: string } {
  const envPath = path.resolve(__dirname, '../../../apps/api/.env');
  const vars: Record<string, string> = {};
  if (fs.existsSync(envPath)) {
    for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx > 0) {
        vars[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
    }
  }
  const url = process.env.SUPABASE_URL ?? vars.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? vars.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required to seed Supabase.');
  }
  return { url, serviceRoleKey };
}

async function upsertTable(
  baseUrl: string,
  serviceRoleKey: string,
  table: string,
  rows: unknown[],
  onConflict: string
): Promise<void> {
  const res = await fetch(
    `${baseUrl}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`,
    {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(rows),
    }
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Upsert ${table} failed (${res.status}): ${body.slice(0, 400)}`);
  }
}

async function main(): Promise<void> {
  const { url, serviceRoleKey } = loadApiEnv();

  // 1. Seed Domains
  await upsertTable(
    url,
    serviceRoleKey,
    'domains',
    DOMAINS.map((d) => ({
      slug: d.slug,
      name: d.name,
      short_name: d.shortName,
      tagline: d.tagline,
      accent_hex: d.accentHex,
      secondary_hex: d.secondaryHex,
      icon_name: d.iconName,
      stt_glossary: d.sttGlossary,
      is_custom: false,
    })),
    'slug'
  );

  // 2. Seed Topics
  const topicRows = DOMAINS.flatMap((d) =>
    d.topics.map((t, idx) => ({
      domain_slug: d.slug,
      slug: t.slug,
      name: t.name,
      description: t.description,
      sort_order: idx,
    }))
  );
  await upsertTable(url, serviceRoleKey, 'topics', topicRows, 'domain_slug,slug');

  // 2b. Seed Illustrated Lessons (Pre-Assessment Cheatsheets)
  await upsertTable(
    url,
    serviceRoleKey,
    'lessons',
    ALL_LESSONS.map((l) => ({
      id: l.id,
      domain_slug: l.domainSlug,
      sort_order: l.order,
      level: l.level ?? Math.min(5, Math.max(1, Math.ceil(l.order / 10))),
      kicker: l.kicker,
      title: l.title,
      fact_summary: l.factSummary,
      how_to_read: l.howToRead ?? null,
      action_step: l.actionStep ?? null,
      key_takeaways: l.keyTakeaways,
      production_trap: l.productionTrap,
      diagram_spec_json: l.diagram,
      read_time_sec: l.readTimeSec,
    })),
    'id'
  );

  // 3. Seed Public Questions (NO rubrics or model answers in this table!)
  await upsertTable(
    url,
    serviceRoleKey,
    'questions',
    ALL_QUESTIONS.map((q) => ({
      id: q.id,
      domain_slug: q.domainSlug,
      topic_slug: q.topicSlug,
      topic_name: q.topicName,
      level: q.level,
      title: q.title,
      prompt: q.prompt,
      constraints: q.constraints,
      time_limit_sec: q.timeLimitSec,
      hint: q.hint,
      diagram_spec_json: q.diagram,
      follow_up_prompt: q.followUpPrompt ?? null,
      recommended_lesson_id: getRecommendedLessonForQuestion(q.id, q.domainSlug)?.id ?? null,
    })),
    'id'
  );

  // 4. Seed Protected Question Solutions (RLS service_role ONLY!)
  await upsertTable(
    url,
    serviceRoleKey,
    'question_solutions',
    ALL_QUESTIONS.map((q) => ({
      question_id: q.id,
      rubric_version: q.rubric.rubricVersion,
      rubric_json: q.rubric,
      model_answer_json: q.modelAnswer,
    })),
    'question_id'
  );

  console.log(
    `Supabase seed COMPLETE: ${DOMAINS.length} domains, ${topicRows.length} topics, ${ALL_LESSONS.length} lessons, ${ALL_QUESTIONS.length} public questions, ${ALL_QUESTIONS.length} RLS-protected solutions.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
