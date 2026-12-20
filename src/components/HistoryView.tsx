import { useMemo, useState } from 'react';
import { Check, MessageSquare, Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { DEFAULT_TOOLS } from '../lib/toolsCatalog';
import type { ConversationRecord } from '../lib/types';

function formatRelativeDate(ms?: number): string {
  if (!ms) return '';
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function HistoryView({
  conversations,
  loading,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRename,
  onTogglePin,
  onDelete,
}: {
  conversations: ConversationRecord[];
  loading: boolean;
  activeConversationId: string | null;
  onSelectConversation: (conv: ConversationRecord) => void;
  onNewChat: () => void;
  onRename: (id: string, title: string) => Promise<void>;
  onTogglePin: (id: string, pinned: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = conversations.filter((c) => {
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
    });
  }, [conversations, search]);

  const handleSaveRename = async (id: string) => {
    const clean = editTitle.trim();
    if (!clean) return;
    await onRename(id, clean);
    setEditingId(null);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Conversation History
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Synced privately to your account. Search, pin, rename, or resume any thread.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white pycode-gradient hover:opacity-95 min-h-[44px] whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New chat</span>
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search titles and message previews..."
          aria-label="Search conversations"
          className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="animate-pulse h-20 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 py-14 px-6 text-center space-y-3">
          <MessageSquare className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {conversations.length === 0 ? 'No saved conversations yet' : 'No threads match your search'}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {conversations.length === 0
              ? 'Start a new AI chat and your conversation history will appear here.'
              : 'Try a different keyword or clear the search filter.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden">
          {filtered.map((conv) => {
            const toolTitle = DEFAULT_TOOLS.find((t) => t.id === conv.toolId)?.shortTitle || 'AI Chat';
            const isEditing = editingId === conv.id;
            const isActive = activeConversationId === conv.id;

            return (
              <div
                key={conv.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                  isActive ? 'bg-indigo-500/5' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                {isEditing ? (
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      maxLength={160}
                      autoFocus
                      className="flex-1 min-h-[40px] rounded-lg border border-indigo-500 bg-white dark:bg-slate-950 px-3 text-sm focus:outline-none"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleSaveRename(conv.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveRename(conv.id)}
                      aria-label="Save title"
                      className="min-h-[40px] min-w-[40px] rounded-lg bg-indigo-600 text-white flex items-center justify-center"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancel rename"
                      className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectConversation(conv)}
                    className="flex-1 text-left min-w-0 space-y-1"
                  >
                    <div className="flex items-center gap-2">
                      {conv.pinned && <Pin className="w-3.5 h-3.5 text-indigo-500 shrink-0" />}
                      <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {conv.title}
                      </p>
                    </div>
                    {conv.lastMessagePreview && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {conv.lastMessagePreview}
                      </p>
                    )}
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 tabular-nums">
                      <span>{toolTitle}</span>
                      <span aria-hidden="true">·</span>
                      <span>{conv.messageCount} msgs</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeDate(conv.updatedAtMs)}</span>
                    </div>
                  </button>
                )}

                {!isEditing && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onTogglePin(conv.id, !conv.pinned)}
                      aria-label={conv.pinned ? 'Unpin conversation' : 'Pin conversation'}
                      className={`min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center transition ${
                        conv.pinned
                          ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10'
                          : 'text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Pin className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(conv.id);
                        setEditTitle(conv.title);
                      }}
                      aria-label="Rename conversation"
                      className="min-h-[40px] min-w-[40px] rounded-lg text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center justify-center transition"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(conv.id)}
                      aria-label="Delete conversation"
                      className="min-h-[40px] min-w-[40px] rounded-lg text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Delete conversation?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              This permanently removes this thread and all saved messages from your account.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = confirmDeleteId;
                  setConfirmDeleteId(null);
                  void onDelete(id);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 min-h-[42px]"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
