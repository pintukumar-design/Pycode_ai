import { useState } from 'react';
import { Download, Image as ImageIcon, RefreshCw } from 'lucide-react';
import { generateStudioImage } from '../lib/apiClient';

const ASPECT_OPTIONS: Array<{ id: '1:1' | '4:3' | '3:4' | '16:9' | '9:16'; label: string }> = [
  { id: '1:1', label: 'Square 1:1' },
  { id: '4:3', label: 'Standard 4:3' },
  { id: '16:9', label: 'Wide 16:9' },
  { id: '3:4', label: 'Portrait 3:4' },
  { id: '9:16', label: 'Mobile 9:16' },
];

const QUICK_PROMPTS = [
  'Minimalist architectural workspace with cool daylight and dark slate desk',
  'Isometric smoked-glass geometric bars glowing softly in cobalt blue on obsidian',
  'Editorial photograph of a modern AI coding studio with large windows',
];

export function ImageStudio({
  onUsageRecorded,
}: {
  imageGenConfigured?: boolean;
  imageGenModel?: string;
  imageGenProvider?: 'openrouter' | 'gemini' | 'pollinations' | 'none';
  onUsageRecorded: (toolId: string, model: string, promptChars: number, responseChars: number) => Promise<void>;
}) {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '4:3' | '3:4' | '16:9' | '9:16'>('1:1');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageResult, setImageResult] = useState<{ url: string; model: string; promptUsed: string } | null>(null);

  const runGeneration = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;
    setLoading(true);
    setError(null);
    try {
      const data = await generateStudioImage(clean, aspectRatio);
      setImageResult({ url: data.imageUrl, model: data.model, promptUsed: clean });
      await onUsageRecorded('image-studio', data.model, clean.length, 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate image.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    await runGeneration(prompt);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          AI Image Studio
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Create high-resolution visuals from text descriptions.
        </p>
      </div>

      <form onSubmit={(e) => void handleGenerate(e)} className="space-y-4">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="Describe subject, environment, lighting, composition, and visual style..."
          className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />

        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setPrompt(sample)}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 px-3 py-2 text-xs text-slate-600 dark:text-slate-400 hover:border-indigo-500/60 hover:text-slate-900 dark:hover:text-slate-100 transition min-h-[38px]"
            >
              {sample}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ASPECT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setAspectRatio(opt.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium min-h-[40px] transition ${
                aspectRatio === opt.id
                  ? 'pycode-gradient text-white'
                  : 'bg-slate-200/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={!prompt.trim() || loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white pycode-gradient hover:opacity-95 disabled:opacity-50 min-h-[48px]"
        >
          <ImageIcon className="w-4 h-4" />
          <span>{loading ? 'Generating image...' : 'Generate image'}</span>
        </button>
      </form>

      {loading && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="aspect-square max-h-[420px] w-full rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
        </div>
      )}

      {!loading && imageResult && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <img
            src={imageResult.url}
            alt={imageResult.promptUsed}
            className="w-full rounded-xl object-contain max-h-[560px] bg-slate-950"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>Model: {imageResult.model}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void runGeneration(imageResult.promptUsed)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Regenerate</span>
              </button>
              <a
                href={imageResult.url}
                download={`pycode-ai-${Date.now()}.jpg`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl pycode-gradient text-white hover:opacity-95 min-h-[40px]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
