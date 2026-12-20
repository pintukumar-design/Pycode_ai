import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useTextToSpeech, useVoiceInput } from '../hooks/useSpeech';
import { MODEL_OPTIONS } from '../lib/toolsCatalog';
import type { ChatMessageRecord, GeminiModelId, ToolDefinition } from '../lib/types';
import { BrandLogoMark, ToolIcon } from './BrandMark';
import { MarkdownRenderer } from './MarkdownRenderer';

export function ChatWorkspace({
  activeTool,
  messages,
  loadingMessages,
  isStreaming,
  selectedModel,
  onSelectModel,
  onSendMessage,
  onStopStreaming,
  onRegenerate,
  onNewChat,
  geminiConfigured,
  remainingQuota,
  error,
  onDismissError,
}: {
  activeTool: ToolDefinition;
  messages: ChatMessageRecord[];
  loadingMessages: boolean;
  isStreaming: boolean;
  selectedModel: GeminiModelId;
  onSelectModel: (model: GeminiModelId) => void;
  onSendMessage: (text: string) => Promise<void>;
  onStopStreaming: () => void;
  onRegenerate: () => Promise<void>;
  onNewChat: () => void;
  geminiConfigured: boolean;
  remainingQuota: number;
  error: string | null;
  onDismissError: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const tts = useTextToSpeech();
  const voice = useVoiceInput((transcript) => {
    setDraft((prev) => (prev ? `${prev} ${transcript}` : transcript));
    inputRef.current?.focus();
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isStreaming]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || isStreaming) return;
    setDraft('');
    await onSendMessage(cleaned);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const lastAssistantIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return i;
    }
    return -1;
  })();

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Compact Workspace Toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#0b1020]/80 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl pycode-gradient flex items-center justify-center text-white shrink-0">
            <ToolIcon name={activeTool.iconName} className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeTool.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {remainingQuota} daily requests remaining
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="sr-only" htmlFor="model-select">
            Select AI model
          </label>
          <select
            id="model-select"
            value={selectedModel}
            onChange={(e) => onSelectModel(e.target.value as GeminiModelId)}
            className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {MODEL_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onNewChat}
            className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New chat</span>
          </button>
        </div>
      </div>

      {/* Scrollable Conversation Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        <div className="max-w-3xl mx-auto space-y-5">
          {!geminiConfigured && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Gemini API key is not configured</p>
                <p className="text-xs leading-relaxed opacity-90">
                  Add <code className="font-mono">GEMINI_API_KEY</code> in Settings &gt; Secrets (or your server <code className="font-mono">.env</code> file) and restart the server to enable live AI responses.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={onDismissError}
                className="text-xs font-medium underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {loadingMessages ? (
            <div className="space-y-4 py-6">
              {[1, 2, 3].map((k) => (
                <div key={k} className="animate-pulse rounded-2xl h-20 bg-slate-200/70 dark:bg-slate-800/60" />
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="py-8 sm:py-14 space-y-8">
              <div className="text-center space-y-3">
                <div className="flex justify-center">
                  <BrandLogoMark size={48} />
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 text-balance">
                  How can {activeTool.shortTitle === 'AI Chat' ? 'PYCODE AI' : activeTool.title} help today?
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                  {activeTool.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {activeTool.quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void onSendMessage(prompt)}
                    disabled={isStreaming}
                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 text-sm text-slate-700 dark:text-slate-300 hover:border-indigo-500/60 hover:bg-indigo-500/5 transition leading-snug min-h-[44px]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3.5 ${
                      isUser
                        ? 'pycode-gradient text-white'
                        : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {isUser ? (
                      <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                    ) : msg.content ? (
                      <MarkdownRenderer content={msg.content} />
                    ) : msg.isStreaming ? (
                      <p className="text-sm text-slate-500 dark:text-slate-400">Thinking...</p>
                    ) : null}

                    {!isUser && !msg.isStreaming && msg.content && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition min-h-[32px]"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>

                        {tts.supported && (
                          <button
                            type="button"
                            onClick={() => tts.speak(msg.id, msg.content)}
                            className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition min-h-[32px]"
                          >
                            {tts.speakingId === msg.id ? (
                              <VolumeX className="w-3.5 h-3.5 text-indigo-500" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                            <span>{tts.speakingId === msg.id ? 'Stop' : 'Listen'}</span>
                          </button>
                        )}

                        {idx === lastAssistantIdx && (
                          <button
                            type="button"
                            onClick={() => void onRegenerate()}
                            disabled={isStreaming}
                            className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition min-h-[32px] disabled:opacity-50"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Regenerate</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0b1020]/90 backdrop-blur-md px-3 sm:px-6 py-3">
        <form onSubmit={(e) => void handleSubmit(e)} className="max-w-3xl mx-auto space-y-2">
          {voice.speechError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 px-1">{voice.speechError}</p>
          )}
          <div className="flex items-end gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2 focus-within:ring-2 focus-within:ring-indigo-500/60 transition">
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              rows={1}
              maxLength={16000}
              placeholder={activeTool.promptPlaceholder}
              className="flex-1 resize-none bg-transparent px-2 py-2 text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none max-h-40"
            />
            <button
              type="button"
              onClick={voice.toggleListening}
              title={voice.supported ? 'Voice input' : 'Voice input unsupported in this browser'}
              aria-label={voice.isListening ? 'Stop voice input' : 'Start voice input'}
              className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition shrink-0 ${
                voice.isListening
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {voice.isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                aria-label="Stop generating"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center transition shrink-0"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Send message"
                className="min-h-[44px] min-w-[44px] rounded-xl pycode-gradient text-white flex items-center justify-center hover:opacity-95 disabled:opacity-40 transition shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
