# PYCODE AI — Your Personal AI Assistant

Published by **Pycode AI Solutions** ([https://pycodeaisolutions.co.in](https://pycodeaisolutions.co.in)).

PYCODE AI is an Android-first, installable Progressive Web App (PWA) built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Express**, **Firebase (Authentication + Cloud Firestore)**, and the **Gemini Interactions API (`@google/genai`)** routed strictly through server-side endpoints.

---

## Features

- **Authentication & Onboarding**: Google Sign-In via Firebase Auth, verified-email enforcement, isolated PII subcollection (`/users/{uid}/private/account`), and first-run theme/model onboarding.
- **Streaming AI Chat**: Real-time SSE token streaming, stateless multi-turn replay (`store: false`), Markdown + GFM tables, copyable code blocks, copy/regenerate responses, stop generation, and model switcher (`gemini-helium`, `gemini-4-neon`, `gemini-4-carbon`).
- **Voice Input & Text-to-Speech**: Uses browser Web Speech APIs with graceful fallback when unsupported.
- **AI Tools Hub**: Filterable dashboard covering General Chat, Coding Assistant, AI Writing Studio, Study Tutor, Smart Translator, Career Assistant, Business Strategist, PDF Summarizer, and AI Image Studio.
- **PDF Summarizer**: Strict client + server validation (`application/pdf`, `.pdf` extension, `%PDF-` signature bytes, configurable size limit) processed in memory without disk storage.
- **AI Image Studio**: Explicitly capability-gated — displays transparent setup instructions unless `IMAGE_GEN_ENABLED=true` and a billing-enabled Gemini API key are configured on the server.
- **Conversation History**: Per-user Firestore persistence with search, pin/unpin, inline rename, resume, and delete confirmation.
- **Theme & Accessibility**: Class-based dark/light mode, accessible focus states, `prefers-reduced-motion`, touch targets >= 40–44px, desktop sidebar, and compact mobile bottom navigation.
- **Installable PWA**: Web App Manifest (`standalone`), PNG icons (192, 512, maskable 512, Apple 180), Workbox offline shell caching, in-app install button (Android + iOS guide), and offline status banner.
- **Role-Based Admin Console**: Overview of live server settings, user plan/quota/suspension management, tool visibility toggles, announcement publishing, and immutable usage log review.
- **Branded Pages**: About Pycode AI Solutions (AI Training, Python & Coding Education, Data Analytics, Website & App Development, Digital Marketing), Privacy Policy, and Terms of Service.

---

## Project Structure

```text
├── server.ts                      # Express backend (auth verify, rate limit, SSE, PDF, image)
├── src/server/
│   ├── auth.ts                    # Zero-IAM Firebase ID token verification via Google JWKS
│   └── gemini.ts                  # Shared @google/genai client & safe error mapping
├── src/lib/
│   ├── firebase.ts                # Firebase SDK init, connection test, structured error handler
│   ├── dataService.ts             # Firestore CRUD adhering to firebase-blueprint.json bounds
│   ├── apiClient.ts               # Bearer-authenticated fetch, SSE parser, multipart upload
│   ├── toolsCatalog.ts            # Brand constants, models, tool prompts, services
│   └── types.ts                   # Shared TypeScript interfaces
├── src/hooks/
│   ├── usePWAInstall.ts           # beforeinstallprompt + iOS Safari detection
│   ├── useOnlineStatus.ts         # navigator.onLine listener
│   └── useSpeech.ts               # Web Speech API dictation & TTS hooks
├── src/components/                # Modular UI views (Chat, Tools, PDF, Images, History, Admin, etc.)
├── public/                        # SVG + RGBA PNG PWA icons (192, 512, maskable, apple-touch)
├── firebase-blueprint.json        # Data schema blueprint
├── firestore.rules                # Hardened Firestore security rules (ESLint verified)
├── security_spec.md               # Security invariants & Dirty Dozen scenarios
└── firestore.rules.test.ts        # Security assertion matrix
```

---

## Environment Variables

Copy `.env.example` to `.env` for local runs (or set values in **Settings > Secrets** in AI Studio):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes | — | Server-side Gemini API key (never prefixed with `VITE_`). |
| `IMAGE_GEN_ENABLED` | No | `false` | Set to `"true"` when a billing-enabled key with image access is active. |
| `IMAGE_GEN_MODEL` | No | `gemini-3.1-flash-lite-image` | Optional override (`gemini-nano-banana-3` or `gemini-3-pro-image`). |
| `ADMIN_BOOTSTRAP_EMAIL` | No | `pintu.insight7@gmail.com` | Verified Google email recognized as admin by the backend API. |
| `RATE_LIMIT_WINDOW_MS` | No | `60000` | Rate limiter window in milliseconds. |
| `RATE_LIMIT_MAX_REQUESTS` | No | `30` | Max API requests per window per IP. |
| `MAX_PDF_UPLOAD_MB` | No | `8` | Maximum PDF file upload size in MB. |

---

## Local Development & Verification

```bash
npm install
npm run dev      # Starts Express + Vite middleware on http://localhost:3000
npm run lint     # Type-checks TypeScript
npm run build    # Builds production frontend + PWA service worker into dist/
```

Lint Firestore security rules:

```bash
npx eslint firestore.rules
```

---

## Connecting Firebase

1. Confirm `firebase-applet-config.json` contains your project's `projectId`, `apiKey`, `authDomain`, `appId`, and `firestoreDatabaseId`.
2. In the **Firebase Console**, verify **Google** is enabled under **Authentication > Sign-in method**, and add your hosted domain to **Authorized domains**.
3. Deploy `firestore.rules` (in AI Studio rules are deployed automatically; manually use `firebase deploy --only firestore:rules`).
4. To grant additional admins, create a document in `/admins/{USER_UID}` with `{ uid, grantedAt, note }`.

---

## Packaging for Android

Because PYCODE AI already exposes a complete installable Web App Manifest, standalone display mode, maskable icons, and offline shell caching, you can package it for Android in two ways:

### Option A: Trusted Web Activity (TWA — Recommended for Play Store)
1. Deploy PYCODE AI to your HTTPS production domain (e.g., Cloud Run or custom domain under `pycodeaisolutions.co.in`).
2. Install Bubblewrap CLI (`npm i -g @bubblewrap/cli`) or open [PWABuilder](https://www.pwabuilder.com).
3. Initialize from your live manifest URL:
   ```bash
   bubblewrap init --manifest=https://your-domain.com/manifest.webmanifest
   bubblewrap build
   ```
4. Publish `/.well-known/assetlinks.json` containing your release keystore SHA-256 fingerprint so Chrome launches the app full-screen without an address bar.
5. Upload the generated `.aab` bundle to Google Play Console.

### Option B: Capacitor Wrapper (Native Plugins)
1. Install `@capacitor/core`, `@capacitor/cli`, and `@capacitor/android`.
2. Point `server.url` in `capacitor.config.ts` to your deployed HTTPS backend (required so server-side `/api/*` Gemini routes stay secure and keys never enter the APK).
3. Run `npx cap add android && npx cap open android` to build and sign in Android Studio.

---

## Security Notes

- Review and tailor `firestore.rules` (including `ADMIN_BOOTSTRAP_EMAIL` and quota rules) before launching publicly to large audiences.
- Keep `GEMINI_API_KEY` exclusively on the server — never place it in client bundles or `VITE_*` variables.
- Never commit `.env` files to source control.
