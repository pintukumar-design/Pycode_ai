import { useState } from 'react';
import { ArrowRight, Check, Moon, ShieldCheck, Sun } from 'lucide-react';
import { APP_BRAND, MODEL_OPTIONS } from '../lib/toolsCatalog';
import type { GeminiModelId, ThemeMode } from '../lib/types';
import { BrandLogoMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

const HERO_IMAGE = '/src/assets/images/pycode_brand_hero_1797770601327.jpg';

export function AuthScreen({
  onSignIn,
  signingIn,
  error,
  theme,
  onToggleTheme,
}: {
  onSignIn: () => void;
  signingIn: boolean;
  error: string | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
}) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090d18] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <BrandLogoMark size={30} />
          <span className="font-display text-lg font-bold tracking-tight">{APP_BRAND.name}</span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 tracking-wide">
              {APP_BRAND.publisher} · {APP_BRAND.tagline}
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4.5vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-balance">
              One focused AI workspace for code, study, and work.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
              Stream responses from Gemini through a protected server, save conversations securely per account, summarize PDFs, draft faster, and install PYCODE AI right on Android or desktop.
            </p>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-2.5 rounded-xl px-6 py-3.5 text-sm font-semibold text-white pycode-gradient hover:opacity-95 disabled:opacity-60 transition min-h-[48px] whitespace-nowrap"
              >
                <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
                {!signingIn && <ArrowRight className="w-4 h-4" />}
              </button>
              <a
                href={APP_BRAND.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-xl px-5 py-3.5 text-sm font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[48px] whitespace-nowrap"
              >
                Visit Pycode AI Solutions
              </a>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-3 gap-4 text-xs text-slate-500 dark:text-slate-400">
              <div>
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">Streaming Chat</p>
                <p className="mt-0.5">Code, writing, tutor &amp; translate</p>
              </div>
              <div>
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">PDF Lab</p>
                <p className="mt-0.5">Validated uploads &amp; summaries</p>
              </div>
              <div>
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">Private Sync</p>
                <p className="mt-0.5">Per-user Firestore history</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 min-h-[280px] lg:min-h-[460px]">
            <img
              src={HERO_IMAGE}
              alt="Blue and violet sculpted glass waves representing PYCODE AI"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 text-white space-y-2">
              <div className="flex items-center gap-2 text-xs text-indigo-200">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Server-side AI routing · Installable Android PWA</span>
              </div>
              <p className="font-display text-lg sm:text-xl font-semibold leading-snug max-w-md">
                Built for learners, developers, and growing teams across web and mobile.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-3">
        <span>© {new Date().getFullYear()} {APP_BRAND.publisher}</span>
        <span>{APP_BRAND.website.replace('https://', '')}</span>
      </footer>
    </div>
  );
}

export function OnboardingModal({
  displayName,
  initialTheme,
  initialModel,
  onComplete,
}: {
  displayName: string;
  initialTheme: ThemeMode;
  initialModel: GeminiModelId;
  onComplete: (prefs: { theme: ThemeMode; preferredModel: GeminiModelId }) => Promise<void>;
}) {
  const [selectedTheme, setSelectedTheme] = useState<ThemeMode>(initialTheme);
  const [selectedModel, setSelectedModel] = useState<GeminiModelId>(initialModel);
  const [saving, setSaving] = useState(false);

  const handleFinish = async () => {
    setSaving(true);
    try {
      await onComplete({ theme: selectedTheme, preferredModel: selectedModel });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <BrandLogoMark size={30} />
            <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Quick Setup</span>
          </div>
          <h2 id="onboarding-title" className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Welcome, {displayName.split(' ')[0]}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Personalize your workspace theme and default assistant speed. You can change these anytime in Settings.
          </p>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Appearance</p>
          <div className="grid grid-cols-2 gap-3">
            {(['dark', 'light'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSelectedTheme(mode)}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium transition min-h-[48px] ${
                  selectedTheme === mode
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <span className="inline-flex items-center gap-2 capitalize">
                  {mode === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                  {mode} mode
                </span>
                {selectedTheme === mode && <Check className="w-4 h-4" />}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Default Assistant Mode</p>
          <div className="space-y-2">
            {MODEL_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedModel(opt.id)}
                className={`w-full text-left rounded-xl border px-4 py-3 transition min-h-[48px] ${
                  selectedModel === opt.id
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{opt.label}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {opt.tier === 'paid' ? 'Paid tier' : 'Standard'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{opt.description}</p>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleFinish()}
          disabled={saving}
          className="w-full rounded-xl py-3 text-sm font-semibold text-white pycode-gradient hover:opacity-95 disabled:opacity-60 transition min-h-[48px]"
        >
          {saving ? 'Saving preferences...' : 'Enter PYCODE AI'}
        </button>
      </div>
    </div>
  );
}
