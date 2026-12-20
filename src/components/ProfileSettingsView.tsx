import { useState } from 'react';
import { Check, LogOut, Moon, Shield, Sun } from 'lucide-react';
import { APP_BRAND, MODEL_OPTIONS } from '../lib/toolsCatalog';
import type { GeminiModelId, ThemeMode, UserProfileRecord } from '../lib/types';
import { PWAInstallButton } from './PWAInstallButton';

const PLAN_TIERS = [
  {
    id: 'free',
    name: 'Starter Free',
    audience: 'For learners & everyday personal productivity',
    limit: '500 daily AI requests',
    features: ['Streaming AI Chat & Coding', 'Study Tutor & Translator', 'PDF Summarizer up to 8 MB', 'Private cloud chat history'],
  },
  {
    id: 'pro',
    name: 'Pro Builder',
    audience: 'For developers, creators & power users',
    limit: '1,500 daily AI requests',
    features: ['Everything in Starter Free', 'Priority reasoning models', 'Image studio access (when configured)', 'Extended conversation archive'],
  },
  {
    id: 'enterprise',
    name: 'Organization',
    audience: 'For training cohorts & business teams',
    limit: 'Custom team quota',
    features: ['Role-based admin controls', 'Custom announcements & tool policies', 'Usage audit dashboards', 'Dedicated onboarding by Pycode AI Solutions'],
  },
] as const;

export function ProfileSettingsView({
  mode,
  profile,
  email,
  isAdmin,
  theme,
  onToggleTheme,
  onSaveProfile,
  onSignOut,
  onOpenLegal,
}: {
  mode: 'profile' | 'settings';
  profile: UserProfileRecord;
  email: string;
  isAdmin: boolean;
  theme: ThemeMode;
  onToggleTheme: (next: ThemeMode) => void;
  onSaveProfile: (updates: { displayName?: string; preferredModel?: GeminiModelId }) => Promise<void>;
  onSignOut: () => void;
  onOpenLegal: (view: 'privacy' | 'terms' | 'about') => void;
}) {
  const [nameDraft, setNameDraft] = useState(profile.displayName);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const usedPct = Math.min(100, Math.round((profile.dailyUsed / Math.max(1, profile.dailyLimit)) * 100));

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim();
    if (!cleaned) return;
    setSaving(true);
    try {
      await onSaveProfile({ displayName: cleaned });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {mode === 'profile' ? 'Account & Plan' : 'Workspace Settings'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {mode === 'profile'
            ? 'Manage your profile details, daily usage quota, and subscription tier roadmap.'
            : 'Configure theme appearance, default assistant model, and PWA installation.'}
        </p>
      </div>

      {/* Account Summary */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {profile.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl pycode-gradient text-white font-display text-xl font-bold flex items-center justify-center shrink-0">
                {profile.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                {profile.displayName}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{email || 'Verified account'}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 capitalize flex items-center gap-1.5">
                {isAdmin && <Shield className="w-3.5 h-3.5 text-indigo-500" />}
                <span>{isAdmin ? 'Administrator' : profile.role}</span>
                <span aria-hidden="true">·</span>
                <span>{profile.plan} plan</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[44px]"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleSaveName(e)} className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label htmlFor="display-name-input" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Display name
            </label>
            <input
              id="display-name-input"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={80}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="sm:self-end">
            <button
              type="submit"
              disabled={saving || !nameDraft.trim()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white pycode-gradient hover:opacity-95 disabled:opacity-50 min-h-[44px]"
            >
              {savedNotice && <Check className="w-4 h-4" />}
              <span>{saving ? 'Saving...' : savedNotice ? 'Saved' : 'Save name'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Usage Quota */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Daily usage quota
          </h2>
          <span className="text-sm font-mono tabular-nums text-slate-700 dark:text-slate-300">
            {profile.dailyUsed} / {profile.dailyLimit}
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full pycode-gradient transition-all"
            style={{ width: `${usedPct}%` }}
          />
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Counters reset automatically each calendar day ({profile.lastUsageDate}). Contact {APP_BRAND.publisher} for team limits.
        </p>
      </section>

      {/* Appearance & Model Defaults */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="space-y-2.5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Theme preference
          </h2>
          <div className="grid grid-cols-2 gap-3 max-w-md">
            {(['dark', 'light'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => onToggleTheme(opt)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium capitalize min-h-[46px] transition ${
                  theme === opt
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                {opt === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                <span>{opt}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Default assistant model
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {MODEL_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => void onSaveProfile({ preferredModel: m.id })}
                className={`text-left rounded-xl border p-4 transition min-h-[48px] ${
                  profile.preferredModel === m.id
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{m.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{m.description}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Install PYCODE AI app
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Install as a standalone PWA on Android, iOS, or desktop.
            </p>
          </div>
          <PWAInstallButton />
        </div>
      </section>

      {/* Subscription-Ready Plan Architecture */}
      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Plans &amp; billing architecture
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Billing integration is not enabled yet. Plans are stored per account and ready to connect to Razorpay or Stripe webhooks.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PLAN_TIERS.map((tier) => {
            const isCurrent = profile.plan === tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-2xl border p-5 space-y-4 ${
                  isCurrent
                    ? 'border-indigo-500 bg-indigo-500/5'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      {tier.name}
                    </h3>
                    {isCurrent && (
                      <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Current</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{tier.audience}</p>
                </div>
                <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {tier.limit}
                </p>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-2">
        <button type="button" onClick={() => onOpenLegal('about')} className="hover:underline min-h-[36px]">
          About Pycode AI Solutions
        </button>
        <span aria-hidden="true">·</span>
        <button type="button" onClick={() => onOpenLegal('privacy')} className="hover:underline min-h-[36px]">
          Privacy Policy
        </button>
        <span aria-hidden="true">·</span>
        <button type="button" onClick={() => onOpenLegal('terms')} className="hover:underline min-h-[36px]">
          Terms of Service
        </button>
      </div>
    </div>
  );
}
