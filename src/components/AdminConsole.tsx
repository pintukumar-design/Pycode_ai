import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import { fetchAdminOverview, type AdminOverviewData } from '../lib/apiClient';
import {
  createAnnouncementAdmin,
  deleteAnnouncementAdmin,
  fetchAllUsersAdmin,
  fetchAnnouncements,
  fetchToolOverrides,
  fetchUsageLogsAdmin,
  toggleAnnouncementAdmin,
  updateUserAdmin,
  upsertToolOverrideAdmin,
} from '../lib/dataService';
import { DEFAULT_TOOLS } from '../lib/toolsCatalog';
import type {
  AnnouncementRecord,
  ToolOverrideRecord,
  UsageLogRecord,
  UserPlan,
  UserProfileRecord,
} from '../lib/types';

type AdminTab = 'overview' | 'users' | 'tools' | 'announcements' | 'usage';

export function AdminConsole({
  adminUid,
  onAnnouncementsChanged,
  onToolsChanged,
}: {
  adminUid: string;
  onAnnouncementsChanged: () => Promise<void>;
  onToolsChanged: () => Promise<void>;
}) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [users, setUsers] = useState<UserProfileRecord[]>([]);
  const [toolOverrides, setToolOverrides] = useState<Record<string, ToolOverrideRecord>>({});
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [logs, setLogs] = useState<UsageLogRecord[]>([]);

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annType, setAnnType] = useState<'info' | 'release' | 'maintenance'>('info');
  const [submittingAnn, setSubmittingAnn] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, usr, tls, anns, uLogs] = await Promise.all([
        fetchAdminOverview(),
        fetchAllUsersAdmin(),
        fetchToolOverrides(true),
        fetchAnnouncements(true),
        fetchUsageLogsAdmin(),
      ]);
      setOverview(ov);
      setUsers(usr);
      const map: Record<string, ToolOverrideRecord> = {};
      for (const t of tls) map[t.toolId] = t;
      setToolOverrides(map);
      setAnnouncements(anns);
      setLogs(uLogs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleUpdateUser = async (
    uid: string,
    updates: Partial<{ plan: UserPlan; dailyLimit: number; disabled: boolean }>
  ) => {
    try {
      await updateUserAdmin(uid, updates);
      setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, ...updates } : u)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update user.');
    }
  };

  const handleToggleTool = async (toolId: string, currentEnabled: boolean) => {
    const base = DEFAULT_TOOLS.find((t) => t.id === toolId);
    if (!base) return;
    const override = toolOverrides[toolId];
    const nextEnabled = !currentEnabled;
    try {
      await upsertToolOverrideAdmin(adminUid, {
        toolId,
        title: override?.title || base.title,
        description: override?.description || base.description,
        category: override?.category || base.category,
        enabled: nextEnabled,
        sortOrder: override?.sortOrder ?? DEFAULT_TOOLS.findIndex((t) => t.id === toolId),
      });
      await loadAll();
      await onToolsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update tool status.');
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    setSubmittingAnn(true);
    try {
      await createAnnouncementAdmin(adminUid, {
        title: annTitle.trim(),
        body: annBody.trim(),
        type: annType,
        active: true,
      });
      setAnnTitle('');
      setAnnBody('');
      await loadAll();
      await onAnnouncementsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish announcement.');
    } finally {
      setSubmittingAnn(false);
    }
  };

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: `Users (${users.length})` },
    { id: 'tools', label: 'Tools' },
    { id: 'announcements', label: 'Announcements' },
    { id: 'usage', label: 'Usage Logs' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Admin Console
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Role-based management for accounts, quotas, AI tools, announcements, and server configuration.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-medium min-h-[40px]"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] transition ${
              tab === t.id
                ? 'pycode-gradient text-white'
                : 'bg-slate-200/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading && !overview ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((k) => (
            <div key={k} className="animate-pulse h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60" />
          ))}
        </div>
      ) : (
        <>
          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Registered users</p>
                  <p className="font-display text-2xl font-bold tabular-nums">{users.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Logged AI calls</p>
                  <p className="font-display text-2xl font-bold tabular-nums">{logs.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Active announcements</p>
                  <p className="font-display text-2xl font-bold tabular-nums">
                    {announcements.filter((a) => a.active).length}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">PDF upload limit</p>
                  <p className="font-display text-2xl font-bold tabular-nums">{overview.maxPdfUploadMb} MB</p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
                {[
                  ['Firebase project', overview.firebaseProjectId],
                  ['Gemini API key', overview.geminiConfigured ? 'Configured on server' : 'Missing — set GEMINI_API_KEY'],
                  ['Image generation', overview.imageGenConfigured ? `Enabled (${overview.imageGenModel})` : 'Disabled — set IMAGE_GEN_ENABLED=true'],
                  ['Rate limit policy', `${overview.rateLimit.maxRequests} requests / ${Math.round(overview.rateLimit.windowMs / 1000)}s`],
                  ['Runtime environment', `${overview.environment} · Node ${overview.nodeVersion}`],
                  ['Primary admin email', overview.adminBootstrapEmail],
                ].map(([label, val]) => (
                  <div key={label} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-slate-500 dark:text-slate-400">{label}</span>
                    <span className="font-mono text-xs text-slate-900 dark:text-slate-100">{val}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">User</th>
                    <th className="px-4 py-3 font-medium">Plan</th>
                    <th className="px-4 py-3 font-medium text-right">Usage</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {users.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{u.displayName}</p>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{u.uid.slice(0, 12)}...</p>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Plan for ${u.displayName}`}
                          value={u.plan}
                          onChange={(e) => {
                            const nextPlan = e.target.value as UserPlan;
                            const nextLimit = nextPlan === 'enterprise' ? 5000 : nextPlan === 'pro' ? 1500 : 500;
                            void handleUpdateUser(u.uid, { plan: nextPlan, dailyLimit: nextLimit });
                          }}
                          className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2 text-xs"
                        >
                          <option value="free">Free (500/day)</option>
                          <option value="pro">Pro (1500/day)</option>
                          <option value="enterprise">Enterprise (5000/day)</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {u.dailyUsed} / {u.dailyLimit}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {u.disabled ? 'Suspended' : 'Active'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleUpdateUser(u.uid, { disabled: !u.disabled })}
                          className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline min-h-[36px] px-2"
                        >
                          {u.disabled ? 'Enable' : 'Suspend'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'tools' && (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              {DEFAULT_TOOLS.map((tool) => {
                const override = toolOverrides[tool.id];
                const enabled = override ? override.enabled : true;
                return (
                  <div key={tool.id} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {override?.title || tool.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {override?.description || tool.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleTool(tool.id, enabled)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-medium min-h-[40px] shrink-0 transition ${
                        enabled
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'announcements' && (
            <div className="space-y-5">
              <form
                onSubmit={(e) => void handleCreateAnnouncement(e)}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <h2 className="font-display text-base font-semibold">Publish announcement</h2>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Title"
                    maxLength={120}
                    required
                    className="sm:col-span-3 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm"
                  />
                  <select
                    value={annType}
                    onChange={(e) => setAnnType(e.target.value as 'info' | 'release' | 'maintenance')}
                    className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
                  >
                    <option value="info">Info</option>
                    <option value="release">Release</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>
                <textarea
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  rows={2}
                  maxLength={800}
                  required
                  placeholder="Short announcement message visible to signed-in users..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
                />
                <button
                  type="submit"
                  disabled={submittingAnn}
                  className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white pycode-gradient min-h-[44px] disabled:opacity-50"
                >
                  {submittingAnn ? 'Publishing...' : 'Publish'}
                </button>
              </form>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                {announcements.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500 dark:text-slate-400 text-center">
                    No announcements published yet.
                  </p>
                ) : (
                  announcements.map((ann) => (
                    <div key={ann.id} className="p-4 flex items-start justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {ann.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">{ann.body}</p>
                        <p className="text-xs text-slate-500 capitalize">
                          {ann.type} · {ann.active ? 'Active' : 'Hidden'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            void toggleAnnouncementAdmin(ann.id, !ann.active).then(async () => {
                              await loadAll();
                              await onAnnouncementsChanged();
                            });
                          }}
                          className="text-xs font-medium text-indigo-600 dark:text-indigo-400 min-h-[36px] px-2"
                        >
                          {ann.active ? 'Hide' : 'Show'}
                        </button>
                        <button
                          type="button"
                          aria-label="Delete announcement"
                          onClick={() => {
                            void deleteAnnouncementAdmin(ann.id).then(async () => {
                              await loadAll();
                              await onAnnouncementsChanged();
                            });
                          }}
                          className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg min-h-[36px] min-w-[36px]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'usage' && (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Tool</th>
                    <th className="px-4 py-3 font-medium">Model</th>
                    <th className="px-4 py-3 font-medium">User UID</th>
                    <th className="px-4 py-3 font-medium text-right">Prompt chars</th>
                    <th className="px-4 py-3 font-medium text-right">Response chars</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500 text-sm">
                        No usage records yet.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-3 text-xs font-medium">{log.toolId}</td>
                        <td className="px-4 py-3 text-xs font-mono text-slate-500">{log.model}</td>
                        <td className="px-4 py-3 text-xs font-mono text-slate-500">{log.userId.slice(0, 10)}...</td>
                        <td className="px-4 py-3 text-xs font-mono text-right tabular-nums">{log.promptChars}</td>
                        <td className="px-4 py-3 text-xs font-mono text-right tabular-nums">{log.responseChars}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
