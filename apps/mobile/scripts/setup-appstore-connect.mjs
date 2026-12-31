#!/usr/bin/env node
/**
 * VivaVoce — Zero-Dependency Apple App Store Connect API Setup & Metadata Sync Script
 *
 * Uses the official App Store Connect REST API v1 (ES256 JWT) to:
 *  1. Register or verify Bundle ID `com.vivavoce.app` in Apple Developer Portal
 *  2. Locate your App Store Connect app record (`com.vivavoce.app`)
 *  3. Populate App Store Version 1.0.0 localization (Description, Keywords, Promotional Text,
 *     Support URL, Marketing URL, Copyright) and App Info localization (Subtitle, Privacy URL)
 *  4. Populate App Review contact info & Guest-mode review notes
 *
 * Usage:
 *   ASC_API_KEY_ID=ABC1234567 \
 *   ASC_API_ISSUER_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx \
 *   ASC_API_PRIVATE_KEY_PATH=~/Downloads/AuthKey_ABC1234567.p8 \
 *   node apps/mobile/scripts/setup-appstore-connect.mjs
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BUNDLE_ID = 'com.vivavoce.app';
const APP_NAME = 'VivaVoce';

const METADATA = {
  subtitle: 'Voice-First Tech Interview Bar', // 30 chars max
  privacyPolicyUrl: 'https://vivavoce-pi.vercel.app/privacy',
  supportUrl: 'https://vivavoce-pi.vercel.app/support',
  marketingUrl: 'https://vivavoce-pi.vercel.app',
  copyright: `© ${new Date().getFullYear()} VivaVoce`,
  keywords: 'interview,python,machine learning,ai,genai,mlops,data science,voice,coding,system design', // 90 chars (<=100)
  promotionalText:
    'Master Python, Data Science, ML, AI, GenAI, Agentic AI & MLOps by speaking answers aloud against a strict 9-guardrail Bar-Raiser grader.',
  description: [
    'Speak it right. Earn the bar.',
    '',
    'VivaVoce is the voice-first, visual-first engineering dojo designed to build real production mastery—not passive flashcard recognition.',
    '',
    'VISUAL-FIRST PROGRESSIVE LESSONS (L1–L5)',
    '• 7 high-impact domains: Python, Data Science, Machine Learning, Artificial Intelligence, Generative AI, Agentic AI, and MLOps.',
    '• 105 canonical interview topics organized progressively from L1 Apprentice Fill-in-the-Blank to L5 Principal War-Room Scenarios.',
    '• Interactive Bad vs. Fixed latency traces, animated vector architecture diagrams with textbook math equations, production logs, and side-by-side code outputs.',
    '',
    'STRICT 9-GUARDRAIL VOICE & ARTICULATION GRADER',
    '• Speak your answer aloud under realistic interview timeboxes.',
    '• No lazy LLM grading: strict 85/15 rubric scoring, buzzword-soup rejection, and critical red-flag caps ensure you only earn S-Rank when your explanation is genuinely airtight.',
    '• 5-dimension communication coaching evaluates articulation clarity, spoken slips, fillers, WPM cadence, structure, and executive confidence.',
    '',
    'EPHEMERAL ANSWER LOCK & FSRS SPACED REPETITION',
    '• See the ideal answer once immediately after grading. Swipe up and it locks—swipe right to inspect your own past transcript and re-answer cleanly to climb from C to S-Rank.',
    '',
    'SEARCH & PROPOSE NEW DOMAINS',
    '• Search across all domains & topics or propose and upvote new engineering tracks directly in the app.',
    '',
    'FREE TO START',
    '• Level 1 drills and all illustrated domain cheatsheets are free forever. Invite friends (+250 bonus points) to unlock upper levels free, or upgrade to VivaVoce Pro ($1.99/mo).',
  ].join('\n'),
  reviewNotes:
    'Guest Mode is enabled right on the login screen ("Continue as Guest") so reviewers can test all L1 voice drills, illustrated lessons, domain search, and grading immediately without creating an account. Microphone access is used solely to record spoken technical interview answers for transcription and scoring.',
};

function base64url(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function createAscJwt(keyId, issuerId, privateKeyPem) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }));
  const payload = base64url(
    JSON.stringify({
      iss: issuerId,
      iat: now,
      exp: now + 15 * 60,
      aud: 'appstoreconnect-v1',
    })
  );
  const signingInput = `${header}.${payload}`;
  const sig = crypto.sign('sha256', Buffer.from(signingInput), {
    key: privateKeyPem,
    dsaEncoding: 'ieee-p1363',
  });
  return `${signingInput}.${base64url(sig)}`;
}

async function ascRequest(token, method, endpoint, body) {
  const res = await fetch(`https://api.appstoreconnect.apple.com${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const detail = json?.errors?.map((e) => `${e.code}: ${e.detail}`).join(' | ') || text;
    throw new Error(`ASC ${method} ${endpoint} -> HTTP ${res.status}: ${detail}`);
  }
  return json;
}

async function main() {
  const keyId = process.env.ASC_API_KEY_ID?.trim();
  const issuerId = process.env.ASC_API_ISSUER_ID?.trim();
  const keyPathRaw = process.env.ASC_API_PRIVATE_KEY_PATH?.trim();

  if (!keyId || !issuerId || !keyPathRaw) {
    console.error('Missing required env vars: ASC_API_KEY_ID, ASC_API_ISSUER_ID, ASC_API_PRIVATE_KEY_PATH');
    process.exit(1);
  }

  const keyPath = keyPathRaw.startsWith('~/')
    ? path.join(os.homedir(), keyPathRaw.slice(2))
    : path.resolve(keyPathRaw);
  const privateKey = fs.readFileSync(keyPath, 'utf8');
  const jwt = createAscJwt(keyId, issuerId, privateKey);

  console.log('1. Checking Bundle ID com.vivavoce.app in Apple Developer Portal...');
  const bundles = await ascRequest(jwt, 'GET', `/v1/bundleIds?filter[identifier]=${encodeURIComponent(BUNDLE_ID)}`);
  let bundleRecord = bundles.data?.find((b) => b.attributes?.identifier === BUNDLE_ID);
  if (!bundleRecord) {
    console.log('   Registering Bundle ID com.vivavoce.app...');
    const created = await ascRequest(jwt, 'POST', '/v1/bundleIds', {
      data: {
        type: 'bundleIds',
        attributes: {
          identifier: BUNDLE_ID,
          name: APP_NAME,
          platform: 'IOS',
        },
      },
    });
    bundleRecord = created.data;
    console.log(`   ✔ Registered Bundle ID (id: ${bundleRecord.id})`);
  } else {
    console.log(`   ✔ Bundle ID already registered (id: ${bundleRecord.id})`);
  }

  console.log('2. Looking up App Store Connect App record...');
  const apps = await ascRequest(jwt, 'GET', `/v1/apps?filter[bundleId]=${encodeURIComponent(BUNDLE_ID)}`);
  const app = apps.data?.[0];
  if (!app) {
    console.log(
      '\n⚠️  Apple does not expose a public REST endpoint to create a brand-new App record.\n' +
        '   Please create the app ONCE in App Store Connect (takes 20 seconds):\n' +
        '   1. Open https://appstoreconnect.apple.com/apps → Click "+" → "New App"\n' +
        '   2. Platform: iOS | Name: VivaVoce | Primary Language: English (U.S.)\n' +
        '   3. Bundle ID: select "com.vivavoce.app" (now registered above!)\n' +
        '   4. SKU: vivavoce-ios-001 | User Access: Full Access → Click "Create"\n' +
        '   Then re-run this script to auto-populate all metadata, URLs, keywords, and review notes!'
    );
    return;
  }

  console.log(`   ✔ Found App "${app.attributes.name}" (Apple ID: ${app.id})`);

  console.log('3. Updating App Info Localization (Subtitle & Privacy Policy URL)...');
  const appInfos = await ascRequest(jwt, 'GET', `/v1/apps/${app.id}/appInfos`);
  const editableInfo = appInfos.data?.[0];
  if (editableInfo) {
    const infoLocs = await ascRequest(jwt, 'GET', `/v1/appInfos/${editableInfo.id}/appInfoLocalizations`);
    const enInfo = infoLocs.data?.find((l) => l.attributes.locale === 'en-US') ?? infoLocs.data?.[0];
    if (enInfo) {
      await ascRequest(jwt, 'PATCH', `/v1/appInfoLocalizations/${enInfo.id}`, {
        data: {
          type: 'appInfoLocalizations',
          id: enInfo.id,
          attributes: {
            subtitle: METADATA.subtitle,
            privacyPolicyUrl: METADATA.privacyPolicyUrl,
          },
        },
      });
      console.log('   ✔ Updated Subtitle & Privacy Policy URL');
    }
  }

  console.log('4. Updating App Store Version 1.0.0 metadata...');
  const versions = await ascRequest(jwt, 'GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS`);
  const version = versions.data?.[0];
  if (version) {
    await ascRequest(jwt, 'PATCH', `/v1/appStoreVersions/${version.id}`, {
      data: {
        type: 'appStoreVersions',
        id: version.id,
        attributes: { copyright: METADATA.copyright },
      },
    });
    const verLocs = await ascRequest(jwt, 'GET', `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`);
    const enVer = verLocs.data?.find((l) => l.attributes.locale === 'en-US') ?? verLocs.data?.[0];
    if (enVer) {
      await ascRequest(jwt, 'PATCH', `/v1/appStoreVersionLocalizations/${enVer.id}`, {
        data: {
          type: 'appStoreVersionLocalizations',
          id: enVer.id,
          attributes: {
            description: METADATA.description,
            keywords: METADATA.keywords,
            promotionalText: METADATA.promotionalText,
            supportUrl: METADATA.supportUrl,
            marketingUrl: METADATA.marketingUrl,
          },
        },
      });
      console.log('   ✔ Populated Description, Keywords, Promotional Text, Support & Marketing URLs');
    }

    // Update App Review notes
    try {
      const revDetail = await ascRequest(jwt, 'GET', `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`);
      if (revDetail?.data?.id) {
        await ascRequest(jwt, 'PATCH', `/v1/appStoreReviewDetails/${revDetail.data.id}`, {
          data: {
            type: 'appStoreReviewDetails',
            id: revDetail.data.id,
            attributes: {
              demoAccountRequired: false,
              notes: METADATA.reviewNotes,
            },
          },
        });
        console.log('   ✔ Updated App Review notes (Guest Mode instructions)');
      }
    } catch {
      console.log('   ℹ️  App Review Detail can be finalized after selecting your build in App Store Connect.');
    }
  }

  console.log('\n🎉 App Store Connect metadata setup complete for VivaVoce (com.vivavoce.app)!');
}

main().catch((err) => {
  console.error('❌ Setup failed:', err.message);
  process.exit(1);
});
