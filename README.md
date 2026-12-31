# VivaVoce — Speak it right. Earn the bar.

**VivaVoce** is an Expo-buildable **iOS & Android** app, **Fastify + Supabase** backend, and **installable Web PWA Landing Page & Admin Portal** built to train engineers to master real technical domains—and articulate them aloud under strict Bar-Raiser scrutiny.

---

## Key Capabilities

- **Visual-First Progressive Lessons (`L1 → L5`)**: 7 launch domains (**Python, Data Science, Machine Learning, Artificial Intelligence, Generative AI, Agentic AI, MLOps**) with **105 canonical interview topics**, interactive **Bad ⇄ Fixed** latency traces, animated textbook vector diagrams + mathematical equations, production terminal logs, and executable code comparisons with explicit runtime outputs.
- **Voice-First Bar-Raiser Arena**: Full-screen question cards with countdown timers, Groq Whisper-v3 domain-glossary transcription, and **9 Anti-Leniency Guardrails** (85/15 rubric ceiling, buzzword-soup rejection, red-flag hard caps, prompt-injection defense, and S-Rank delivery gate).
- **Articulation & Executive Communication Engine**: Scores spoken responses across 5 dimensions (*Articulation Clarity, Grammar & Style, Fluency & Pacing, Structure & Cohesion, Executive Confidence*), infers STT articulation slips, tracks filler words/hesitations/WPM, and surfaces longitudinal delivery trends.
- **Ephemeral Model-Answer Lock + FSRS Spaced Repetition**: Ideal answers are visible once immediately after grading and locked once swiped away; swipe right to review past transcripts/scores and re-answer to climb from C to S-Rank.
- **Searchable Domains + Community Domain Proposals**: Learners search domains/topics live in both Mobile & Web and propose or upvote new domains.
- **Admin Portal & Skill-Driven Lesson Generator (`/admin`)**: Authenticated control plane where admins review proposals, refine progressive 15-topic L1–L5 syllabi (manually or via 1-click AI auto-draft), launch async skill-validated Lesson & Question generation jobs that hot-reload directly into Supabase, manage users/billing, and test transcripts in the Live 9-Guardrail Grader Lab.
- **Accessible Monetization**: Unlimited Level 1 & all domain cheatsheets free forever; invite friends (`+250` bonus pts) to unlock L2–L5 free, or upgrade to **Vivavo Pro ($2/mo)** / **Career Accelerator ($5/mo)**.

---

## Monorepo Architecture

```text
├── apps/
│   ├── mobile/          # Expo SDK 54 / React Native (iOS & Android)
│   ├── api/             # Fastify 5 API, Strict 9-Guardrail Grader, STT, Admin Generator
│   └── web/             # Vite + React 19 Installable PWA Landing Page & Admin Portal
├── packages/
│   ├── shared/          # Zod schemas, deterministic scorer, articulation analyzer, FSRS
│   ├── content-sdk/     # Curriculum bank, validators, Supabase seeders & population scripts
│   └── grader-evals/    # Anti-leniency benchmark suite (buzzword soup, red flags, injection)
├── supabase/
│   └── migrations/      # PostgreSQL schema, RLS policies, domain proposals & jobs
├── docs/
│   ├── skills/          # populate-question-bank/SKILL.md content-authoring contract
│   └── app-store/       # Branding assets & App Store / Play Store icon kits
└── .github/workflows/   # CI (typecheck, validate, test, build) + GitHub Pages PWA deploy
```

---

## Quick Start

### 1. Prerequisites
- Node.js 22+
- `pnpm@10.30.3` (`corepack enable`)
- Xcode / iOS Simulator or Android Studio (for native mobile builds)

### 2. Install & Configure
```bash
pnpm install
cp apps/api/.env.example apps/api/.env
```
Fill in your keys in `apps/api/.env` (never commit `.env` files):
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (optional: runs cleanly with local JSON store if omitted)
- `GROQ_API_KEY` (free dev Whisper STT + LLM grading) and/or `GEMINI_API_KEY` / `OPENAI_API_KEY`
- `VIVAVO_ADMIN_EMAIL`, `VIVAVO_ADMIN_PASSWORD`, `VIVAVO_ADMIN_API_KEY`

### 3. Run Locally
```bash
# 1. Start the Fastify API (http://localhost:4000)
pnpm dev:api

# 2. Start the Web PWA Landing Page & Admin Portal (http://localhost:5173 & /#/admin)
pnpm dev:web

# 3. Start Expo Mobile (iOS Simulator / Android Emulator)
pnpm ios
```

### 4. Verification & Quality Gates
```bash
pnpm typecheck         # TypeScript across all apps & packages
pnpm content:validate  # Validate all diagrams, rubrics & skill contracts
pnpm test              # Unit, API & anti-leniency grader evaluation suites
pnpm build:web         # Production PWA bundle in apps/web/dist
```

---

## CI/CD Workflows & Live Deployments

- **Live Web PWA (Vercel Production):** `https://vivavoce-pi.vercel.app` (Admin Portal: `https://vivavoce-pi.vercel.app/#/admin`)
- **Native Store Releases (Zero Expo Paid Plan Required):**
  - **Local iOS App Store ($0):**
    ```bash
    cd apps/mobile && npx expo prebuild --platform ios --clean
    open ios/VivaVoce.xcworkspace
    # In Xcode: Signing & Capabilities -> pick Apple Developer Team -> Destination: Any iOS Device (arm64) -> Product -> Archive -> Distribute App -> App Store Connect
    ```
  - **Local Android Play Store ($0):**
    ```bash
    cd apps/mobile && npx expo prebuild --platform android --clean
    cd android && ./gradlew bundleRelease
    # Upload android/app/build/outputs/bundle/release/app-release.aab in Google Play Console
    ```
- **[`.github/workflows/ci.yml`](.github/workflows/ci.yml)**: Runs on every push and pull request to `main` (`typecheck`, `content:validate`, `test`, and Web PWA `build`).
- **[`.github/workflows/deploy-vercel.yml`](.github/workflows/deploy-vercel.yml)**: Builds `@vivavo/web` and deploys production to Vercel on push to `main` (and preview deployments on PRs).
- **[`.github/workflows/ios-appstore.yml`](.github/workflows/ios-appstore.yml)**: **$0 Native Xcode (`macos-15`)** archive, export `.ipa`, and App Store Connect upload via `xcrun altool` (uses `APPLE_TEAM_ID`, `APPLE_DIST_CERT_P12_BASE64`, `APPLE_DIST_CERT_PASSWORD`, `APPLE_PROVISIONING_PROFILE_BASE64`, `APPLE_PROVISIONING_PROFILE_NAME`, `ASC_API_KEY_ID`, `ASC_API_ISSUER_ID`, `ASC_API_PRIVATE_KEY_BASE64`).
- **[`.github/workflows/android-playstore.yml`](.github/workflows/android-playstore.yml)**: **$0 Native Gradle (`ubuntu-latest`)** release `.aab` builder for Google Play Console.
- **[`.github/workflows/deploy-web.yml`](.github/workflows/deploy-web.yml)**: Optional GitHub Pages PWA backup deployment.
