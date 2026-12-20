import { useRef, useState } from 'react';
import { AlertCircle, Check, Copy, FileText, Trash2, Upload, Volume2, VolumeX } from 'lucide-react';
import { useTextToSpeech } from '../hooks/useSpeech';
import { summarizePdfDocument } from '../lib/apiClient';
import type { GeminiModelId } from '../lib/types';
import { MarkdownRenderer } from './MarkdownRenderer';

const PRESET_PROMPTS = [
  {
    label: 'Executive Summary',
    prompt: 'Provide a crisp executive summary with structured headings, core arguments, and top 5 takeaways.',
  },
  {
    label: 'Action Items & Dates',
    prompt: 'Extract every key date, deadline, metric, responsibility, and action item mentioned in this PDF.',
  },
  {
    label: 'Study Notes & Quiz',
    prompt: 'Create structured study notes from this PDF followed by 5 self-check questions with brief answers.',
  },
  {
    label: 'Risk & Gap Review',
    prompt: 'Identify assumptions, open questions, potential risks, and missing information in this document.',
  },
];

export function PdfWorkspace({
  maxUploadMb,
  selectedModel,
  geminiConfigured,
  onUsageRecorded,
}: {
  maxUploadMb: number;
  selectedModel: GeminiModelId;
  geminiConfigured: boolean;
  onUsageRecorded: (toolId: string, model: string, promptChars: number, responseChars: number) => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState(PRESET_PROMPTS[0].prompt);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ summary: string; fileName: string; sizeBytes: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const tts = useTextToSpeech();

  const validateAndSelect = (candidate: File | null) => {
    setError(null);
    if (!candidate) return;
    const isPdfExt = candidate.name.toLowerCase().endsWith('.pdf');
    if (candidate.type !== 'application/pdf' || !isPdfExt) {
      setError('Please select a valid PDF file (.pdf).');
      return;
    }
    if (candidate.size > maxUploadMb * 1024 * 1024) {
      setError(`File exceeds the maximum allowed size of ${maxUploadMb} MB.`);
      return;
    }
    setFile(candidate);
    setResult(null);
  };

  const handleAnalyze = async () => {
    if (!file) {
      setError('Upload a PDF document first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await summarizePdfDocument(file, prompt, selectedModel);
      setResult({ summary: res.summary, fileName: res.fileName, sizeBytes: res.sizeBytes });
      await onUsageRecorded('pdf-summarizer', res.model, prompt.length, res.responseChars);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze the PDF.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          PDF Summarizer
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Upload a validated PDF up to <span className="tabular-nums">{maxUploadMb}</span> MB for server-side analysis. Files are processed in memory and not stored permanently.
        </p>
      </div>

      {!geminiConfigured && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>Add <code className="font-mono">GEMINI_API_KEY</code> in Settings &gt; Secrets to enable live PDF summarization.</span>
        </div>
      )}

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          validateAndSelect(e.dataTransfer.files?.[0] || null);
        }}
        className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-6 sm:p-8 text-center space-y-4"
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => validateAndSelect(e.target.files?.[0] || null)}
        />

        {file ? (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-left bg-slate-50 dark:bg-slate-800/60 rounded-xl p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {file.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {(file.size / 1024 / 1024).toFixed(2)} MB · PDF validated
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setResult(null);
                if (inputRef.current) inputRef.current.value = '';
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 min-h-[40px]"
            >
              <Trash2 className="w-4 h-4" />
              Remove
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Drop a PDF here or browse your device
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                application/pdf · Max {maxUploadMb} MB · Signature verified on server
              </p>
            </div>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition min-h-[44px]"
            >
              Choose PDF file
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {PRESET_PROMPTS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setPrompt(preset.prompt)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition min-h-[40px] ${
                prompt === preset.prompt
                  ? 'pycode-gradient text-white'
                  : 'bg-slate-200/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          maxLength={4000}
          placeholder="Ask a specific question or instruct how to summarize this PDF..."
          className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleAnalyze()}
          disabled={!file || loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white pycode-gradient hover:opacity-95 disabled:opacity-50 transition min-h-[48px]"
        >
          <FileText className="w-4 h-4" />
          <span>{loading ? 'Analyzing document...' : 'Analyze PDF'}</span>
        </button>
      </div>

      {result && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Analysis: {result.fileName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {(result.sizeBytes / 1024 / 1024).toFixed(2)} MB processed
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              {tts.supported && (
                <button
                  type="button"
                  onClick={() => tts.speak('pdf-summary', result.summary)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                >
                  {tts.speakingId === 'pdf-summary' ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{tts.speakingId === 'pdf-summary' ? 'Stop' : 'Listen'}</span>
                </button>
              )}
            </div>
          </div>
          <MarkdownRenderer content={result.summary} />
        </div>
      )}
    </div>
  );
}
