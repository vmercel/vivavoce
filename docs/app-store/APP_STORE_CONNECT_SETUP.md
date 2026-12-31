# VivaVoce — Apple App Store Connect Setup & Submission Kit

Everything needed to configure **VivaVoce** (`com.vivavoce.app`) in **App Store Connect** — either automatically via our API script (`apps/mobile/scripts/setup-appstore-connect.mjs`) or via copy-paste in 3 minutes.

---

## Step 1 — One-Time Apple App Store Connect API Key (Enables Full Automation)
1. Open **https://appstoreconnect.apple.com/access/integrations/api**
2. Click **Generate API Key** → Name: `VivaVoce CI` → Access: **App Manager** (or **Admin**)
3. Copy:
   - **Issuer ID** (top of page)
   - **Key ID** (in the key row)
   - Download **`AuthKey_<KEY_ID>.p8`** (Apple lets you download it once)
4. Run our zero-dependency setup script to register `com.vivavoce.app` & populate all App Store Connect metadata automatically:
   ```bash
   ASC_API_KEY_ID="YOUR_KEY_ID" \
   ASC_API_ISSUER_ID="YOUR_ISSUER_ID" \
   ASC_API_PRIVATE_KEY_PATH="~/Downloads/AuthKey_YOUR_KEY_ID.p8" \
   node apps/mobile/scripts/setup-appstore-connect.mjs
   ```

---

## Step 2 — Create the App Record in App Store Connect (20 seconds)
*(Apple requires creating a brand-new App record once in the web UI.)*
1. Go to **https://appstoreconnect.apple.com/apps** → click **`+` → New App**
2. Fill in:
   - **Platforms:** `iOS`
   - **Name:** `VivaVoce`
   - **Primary Language:** `English (U.S.)`
   - **Bundle ID:** `com.vivavoce.app`
   - **SKU:** `vivavoce-ios-001`
   - **User Access:** `Full Access`

---

## Step 3 — App Store Listing Metadata (Ready to Auto-Sync or Paste)

| Field | Value |
|---|---|
| **App Name** | `VivaVoce` |
| **Subtitle** *(30 chars)* | `Voice-First Tech Interview Bar` |
| **Primary Category** | `Education` |
| **Secondary Category** | `Developer Tools` |
| **Age Rating** | `4+` (No objectionable content) |
| **Privacy Policy URL** | `https://vivavoce-pi.vercel.app/privacy` |
| **Support URL** | `https://vivavoce-pi.vercel.app/support` |
| **Marketing URL** | `https://vivavoce-pi.vercel.app` |
| **Terms of Use URL** | `https://vivavoce-pi.vercel.app/terms` |
| **Copyright** | `© 2026 VivaVoce` |
| **Keywords** *(90/100 chars)* | `interview,python,machine learning,ai,genai,mlops,data science,voice,coding,system design` |
| **Export Compliance** | `No` (already set via `ITSAppUsesNonExemptEncryption = false` in `Info.plist`) |

### Promotional Text *(137/170 chars)*
> Master Python, Data Science, ML, AI, GenAI, Agentic AI & MLOps by speaking answers aloud against a strict 9-guardrail Bar-Raiser grader.

### Ready-Made Screenshots & Icon Assets
- **App Icon (1024×1024):** `docs/app-store/app-store-icon-1024.png`
- **iPhone 6.7" Display (6 framed screens):** `docs/app-store/ios-6.7/01-speak-it-right.png` … `06-free-tier-and-otp.png`
- **iPhone 6.5" Display (6 framed screens):** `docs/app-store/ios-6.5/01-speak-it-right.png` … `06-free-tier-and-otp.png`

---

## Step 4 — App Privacy ("Nutrition Label") Answers
In App Store Connect → **App Privacy → Get Started**:
- **Do you collect data from this app?** `Yes`
- Select ONLY:
  1. **Contact Info → Email Address & Name** — Purpose: *App Functionality*, Linked to user: *Yes*, Used for tracking: *No*
  2. **User Content → Audio Data** (spoken answers) — Purpose: *App Functionality*, Linked to user: *Yes*, Used for tracking: *No*
  3. **Usage Data → Product Interaction** (lesson/quiz progress) — Purpose: *App Functionality*, Linked to user: *Yes*, Used for tracking: *No*
- **Third-Party Advertising / Tracking:** `No`

---

## Step 5 — Optional In-App Subscriptions (App Store Connect → Subscriptions)
Create Subscription Group: **`VivaVoce Access`**
1. **Product ID:** `com.vivavoce.pro.monthly` — Reference Name: `VivaVoce Pro Monthly` — Price: **`$1.99 / month`**
2. **Product ID:** `com.vivavoce.team.monthly` — Reference Name: `VivaVoce Career Accelerator Monthly` — Price: **`$4.99 / month`**

---

## Step 6 — Upload Your First iOS Build ($0 via Xcode — Already Open!)
1. In Xcode (`apps/mobile/ios/VivaVoce.xcworkspace`), select **VivaVoce → Signing & Capabilities** → pick your **Apple Developer Team**.
2. Set destination to **Any iOS Device (arm64)**.
3. Click **Product → Archive → Distribute App → App Store Connect → Upload**.
4. In App Store Connect → **iOS 1.0 → Build**, select Build `1` and click **Add for Review**!
