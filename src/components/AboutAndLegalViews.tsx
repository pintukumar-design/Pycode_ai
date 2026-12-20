import { ArrowUpRight } from 'lucide-react';
import { APP_BRAND, PYCODE_SERVICES } from '../lib/toolsCatalog';

const STUDIO_IMG = '/src/assets/images/pycode_about_studio_1797770602568.jpg';
const EDU_IMG = '/src/assets/images/pycode_service_education_1797770601504.jpg';
const ANALYTICS_IMG = '/src/assets/images/pycode_service_analytics_1797770601514.jpg';

export function AboutView() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-4">
          <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
            {APP_BRAND.name} · Published by {APP_BRAND.publisher}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Practical AI education, engineering, and digital growth.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            Pycode AI Solutions builds applied software, trains the next generation of engineers and analysts, and helps ambitious organizations adopt artificial intelligence with clarity and discipline.
          </p>
          <div className="pt-2">
            <a
              href={APP_BRAND.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white pycode-gradient hover:opacity-95 transition min-h-[46px]"
            >
              <span>Visit pycodeaisolutions.co.in</span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        </div>
        <div className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[240px]">
          <img
            src={STUDIO_IMG}
            alt="Pycode AI Solutions modern engineering and training studio"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
          Core Services
        </h2>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
          {PYCODE_SERVICES.map((service) => (
            <div
              key={service.number}
              className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline"
            >
              <span className="sm:col-span-1 font-mono text-sm text-indigo-600 dark:text-indigo-400 tabular-nums">
                {service.number}.
              </span>
              <h3 className="sm:col-span-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {service.title}
              </h3>
              <p className="sm:col-span-7 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {service.summary}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <figure className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="aspect-[4/3] overflow-hidden bg-slate-900">
            <img
              src={EDU_IMG}
              alt="Clean laptop and notebook workspace for Python and AI coding education"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <figcaption className="p-4 space-y-1">
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Hands-On AI &amp; Python Training
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Structured workshops designed around real-world coding, API integration, and modern tooling.
            </p>
          </figcaption>
        </figure>

        <figure className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="aspect-[4/3] overflow-hidden bg-slate-900">
            <img
              src={ANALYTICS_IMG}
              alt="Ascending smoked-glass geometric bars representing data analytics"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <figcaption className="p-4 space-y-1">
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Data Analytics &amp; Product Engineering
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              From executive dashboards and SQL pipelines to responsive web and Android applications.
            </p>
          </figcaption>
        </figure>
      </section>

      <footer className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <span>{APP_BRAND.name} v{APP_BRAND.version} · {APP_BRAND.tagline}</span>
        <span>© {new Date().getFullYear()} {APP_BRAND.publisher}</span>
      </footer>
    </div>
  );
}

export function LegalView({ type }: { type: 'privacy' | 'terms' }) {
  const isPrivacy = type === 'privacy';
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="space-y-1 border-b border-slate-200 dark:border-slate-800 pb-4">
        <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
          {APP_BRAND.publisher}
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Effective December 2026 · Applies to {APP_BRAND.name} ({APP_BRAND.website})
        </p>
      </div>

      {isPrivacy ? (
        <div className="space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">1. Account Data &amp; Storage</h2>
            <p>PYCODE AI uses Google Sign-In through Firebase Authentication. Your display name, theme preference, and conversation threads are stored privately under your user ID in Cloud Firestore. Your email address is isolated in a restricted private account record accessible only to you and verified administrators.</p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">2. AI Processing &amp; Uploaded PDFs</h2>
            <p>Prompts and PDF uploads are transmitted securely to our server and forwarded to the configured Gemini API using stateless requests (<code className="font-mono text-xs">store: false</code>). Uploaded PDFs are processed in memory for summarization and are not stored on server disks or in Firestore.</p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">3. Voice &amp; Local Preferences</h2>
            <p>Optional microphone dictation and text-to-speech use your browser&apos;s built-in Web Speech APIs. Theme preferences are cached locally on your device so the interface loads without flicker.</p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">4. Your Controls</h2>
            <p>You can delete individual conversations and their messages at any time from Conversation History. For account deletion or privacy inquiries, contact {APP_BRAND.publisher} via {APP_BRAND.website}.</p>
          </section>
        </div>
      ) : (
        <div className="space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">1. Acceptable Use</h2>
            <p>You agree to use PYCODE AI responsibly and in compliance with applicable laws. Do not upload sensitive secrets, private credentials, malware, or unlawful content, and do not attempt to bypass rate limits, usage quotas, or authentication controls.</p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">2. AI Output Accuracy</h2>
            <p>Responses are generated by automated language models and may contain inaccuracies or omissions. Always independently verify critical code, legal, medical, academic, or financial decisions before relying on generated content.</p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">3. Usage Limits &amp; Service Availability</h2>
            <p>Daily usage quotas and API rate limits protect service reliability. Features requiring external service configuration (such as image generation) remain clearly marked until configured by the operator.</p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">4. Publisher &amp; Updates</h2>
            <p>PYCODE AI is published by {APP_BRAND.publisher} ({APP_BRAND.website}). Terms may be updated as new features or subscription plans roll out.</p>
          </section>
        </div>
      )}
    </div>
  );
}
