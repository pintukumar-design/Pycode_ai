import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  FileText,
  History,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  Shield,
  Sun,
  User as UserIcon,
  WifiOff,
  X,
} from 'lucide-react';
import { AboutView, LegalView } from './components/AboutAndLegalViews';
import { AdminConsole } from './components/AdminConsole';
import { AuthScreen, OnboardingModal } from './components/AuthOnboarding';
import { BrandLogoMark } from './components/BrandMark';
import { ChatWorkspace } from './components/ChatWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryView } from './components/HistoryView';
import { ImageStudio } from './components/ImageStudio';
import { PdfWorkspace } from './components/PdfWorkspace';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ToolsHub } from './components/ToolsHub';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { fetchCapabilities, streamAIChat } from './lib/apiClient';
import {
  checkIsAdminRecord,
  createConversation,
  deleteConversationWithMessages,
  ensureUserProfile,
  fetchAnnouncements,
  fetchConversations,
  fetchMessages,
  fetchToolOverrides,
  getTodayDateKey,
  recordUsage,
  renameOrPinConversation,
  saveMessage,
  updateConversationSummary,
  updateUserPreferences,
} from './lib/dataService';
import { auth, googleProvider } from './lib/firebase';
import { APP_BRAND, DEFAULT_TOOLS } from './lib/toolsCatalog';
import type {
  AnnouncementRecord,
  AppView,
  ChatMessageRecord,
  ConversationRecord,
  GeminiModelId,
  ServerCapabilities,
  ThemeMode,
  ToolDefinition,
  ToolOverrideRecord,
  UserProfileRecord,
} from './lib/types';

function resolveInitialTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem('pycode-theme');
    return stored === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [theme, setTheme] = useState<ThemeMode>(resolveInitialTheme);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [capabilities, setCapabilities] = useState<ServerCapabilities>({
    geminiConfigured: true,
    imageGenConfigured: true,
    imageGenProvider: 'pollinations',
    imageGenModel: 'pollinations-flux (free)',
    maxPdfUploadMb: 8,
    rateLimitMax: 30,
    rateLimitWindowMs: 60000,
    models: [],
    appVersion: APP_BRAND.version,
  });

  const [view, setView] = useState<AppView>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeToolId, setActiveToolId] = useState<string>('general-chat');
  const [selectedModel, setSelectedModel] = useState<GeminiModelId>('gemini-helium');

  const [toolOverrides, setToolOverrides] = useState<ToolOverrideRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [dismissedAnnIds, setDismissedAnnIds] = useState<string[]>([]);

  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('pycode-theme', theme);
    } catch {
      // Ignore storage failures
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0b0f1c' : '#f8fafc');
    }
  }, [theme]);

  // Honor PWA shortcut query (?tab=tools or ?tab=chat)
  useEffect(() => {
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    if (tabParam === 'tools') setView('tools');
    if (tabParam === 'chat') setView('chat');
  }, []);

  // Load non-sensitive server capabilities
  useEffect(() => {
    void fetchCapabilities()
      .then((caps) => setCapabilities(caps))
      .catch(() => {
        // Keep safe defaults
      });
  }, []);

  const refreshAnnouncements = useCallback(async (adminFlag: boolean) => {
    const anns = await fetchAnnouncements(adminFlag);
    setAnnouncements(anns.filter((a) => a.active));
  }, []);

  const refreshTools = useCallback(async (adminFlag: boolean) => {
    const list = await fetchToolOverrides(adminFlag);
    setToolOverrides(list);
  }, []);

  // Auth listener & profile/history bootstrap
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setUserEmail('');
        setIsAdmin(false);
        setConversations([]);
        setMessages([]);
        setActiveConversationId(null);
        setAuthReady(true);
        return;
      }

      try {
        const [{ profile: userProfile, email }, adminDocExists] = await Promise.all([
          ensureUserProfile(user),
          checkIsAdminRecord(user.uid),
        ]);
        const adminResolved =
          adminDocExists ||
          (user.emailVerified &&
            (user.email || '').toLowerCase() === APP_BRAND.adminBootstrapEmail.toLowerCase());

        setProfile(userProfile);
        setUserEmail(email);
        setIsAdmin(adminResolved);
        setSelectedModel(userProfile.preferredModel || 'gemini-helium');
        if (userProfile.theme === 'light' || userProfile.theme === 'dark') {
          setTheme(userProfile.theme);
        }

        setLoadingConversations(true);
        const [convs] = await Promise.all([
          fetchConversations(user.uid),
          refreshAnnouncements(adminResolved),
          refreshTools(adminResolved),
        ]);
        setConversations(convs);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to load your account.');
      } finally {
        setLoadingConversations(false);
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [refreshAnnouncements, refreshTools]);

  // Merge tool catalog with admin overrides
  const availableTools = useMemo<ToolDefinition[]>(() => {
    const overrideMap = new Map(toolOverrides.map((o) => [o.toolId, o]));
    return DEFAULT_TOOLS.filter((base) => {
      const ov = overrideMap.get(base.id);
      return ov ? ov.enabled : true;
    }).map((base) => {
      const ov = overrideMap.get(base.id);
      if (!ov) return base;
      return { ...base, title: ov.title, description: ov.description, category: ov.category };
    });
  }, [toolOverrides]);

  const activeTool = useMemo(
    () => availableTools.find((t) => t.id === activeToolId) || DEFAULT_TOOLS[0],
    [activeToolId, availableTools]
  );

  const remainingQuota = useMemo(() => {
    if (!profile) return 0;
    const today = getTodayDateKey();
    const usedToday = today > profile.lastUsageDate ? 0 : profile.dailyUsed;
    return Math.max(0, profile.dailyLimit - usedToday);
  }, [profile]);

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled.';
      setAuthError(msg.includes('popup-closed') ? 'Sign-in window was closed before completing.' : 'Unable to sign in with Google right now. Please try again.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    abortControllerRef.current?.abort();
    await signOut(auth);
    setView('chat');
  };

  const handleToggleTheme = (next?: ThemeMode) => {
    const target: ThemeMode = next ?? (theme === 'dark' ? 'light' : 'dark');
    setTheme(target);
    if (firebaseUser) {
      void updateUserPreferences(firebaseUser.uid, { theme: target }).catch(() => {
        // Non-blocking preference sync
      });
    }
  };

  const handleSaveProfile = async (updates: { displayName?: string; preferredModel?: GeminiModelId }) => {
    if (!firebaseUser || !profile) return;
    await updateUserPreferences(firebaseUser.uid, updates);
    setProfile({ ...profile, ...updates });
    if (updates.preferredModel) setSelectedModel(updates.preferredModel);
  };

  const handleCompleteOnboarding = async (prefs: { theme: ThemeMode; preferredModel: GeminiModelId }) => {
    if (!firebaseUser || !profile) return;
    setTheme(prefs.theme);
    setSelectedModel(prefs.preferredModel);
    await updateUserPreferences(firebaseUser.uid, {
      theme: prefs.theme,
      preferredModel: prefs.preferredModel,
      onboardingCompleted: true,
    });
    setProfile({ ...profile, ...prefs, onboardingCompleted: true });
  };

  const handleNewChat = (toolId?: string) => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setActiveConversationId(null);
    setMessages([]);
    setChatError(null);
    if (toolId) setActiveToolId(toolId);
    setView('chat');
    setMobileMenuOpen(false);
  };

  const handleSelectTool = (tool: ToolDefinition) => {
    setMobileMenuOpen(false);
    if (tool.routeView === 'documents') {
      setView('documents');
      return;
    }
    if (tool.routeView === 'images') {
      setView('images');
      return;
    }
    handleNewChat(tool.id);
  };

  const handleSelectConversation = async (conv: ConversationRecord) => {
    if (!firebaseUser) return;
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setChatError(null);
    setActiveConversationId(conv.id);
    setActiveToolId(conv.toolId);
    setSelectedModel(conv.model);
    setView('chat');
    setMobileMenuOpen(false);
    setLoadingMessages(true);
    try {
      const loaded = await fetchMessages(firebaseUser.uid, conv.id);
      setMessages(loaded);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to load conversation messages.');
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleUsageRecorded = async (
    toolId: string,
    model: string,
    promptChars: number,
    responseChars: number
  ) => {
    if (!firebaseUser || !profile) return;
    try {
      const updated = await recordUsage(firebaseUser.uid, profile, toolId, model, promptChars, responseChars);
      setProfile((prev) => (prev ? { ...prev, ...updated } : prev));
    } catch {
      // Usage log sync error shouldn't wipe displayed AI output
    }
  };

  const runAssistantTurn = async (promptText: string, existingHistory: ChatMessageRecord[], convId: string, baseMessages: ChatMessageRecord[]) => {
    if (!firebaseUser || !profile) return;

    const tempAssistantId = `temp_asst_${Date.now()}`;
    const placeholder: ChatMessageRecord = {
      id: tempAssistantId,
      ownerId: firebaseUser.uid,
      conversationId: convId,
      role: 'assistant',
      content: '',
      toolId: activeTool.id,
      model: selectedModel,
      isStreaming: true,
    };
    setMessages([...baseMessages, placeholder]);
    setIsStreaming(true);
    setChatError(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let liveText = '';

    try {
      const streamedText = await streamAIChat({
        toolId: activeTool.id,
        model: selectedModel,
        prompt: promptText,
        history: existingHistory
          .filter((m) => !m.isStreaming && m.content.trim().length > 0)
          .map((m) => ({ role: m.role, content: m.content })),
        signal: controller.signal,
        onDelta: (chunk) => {
          liveText += chunk;
          const snapshot = liveText;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, content: snapshot } : m
            )
          );
        },
      });

      const finalContent = streamedText.trim() || 'No response text was returned.';
      const savedAssistant = await saveMessage(firebaseUser.uid, convId, {
        role: 'assistant',
        content: finalContent,
        toolId: activeTool.id,
        model: selectedModel,
      });

      setMessages((prev) =>
        prev.map((m) => (m.id === tempAssistantId ? savedAssistant : m))
      );

      const convObj = conversations.find((c) => c.id === convId);
      const nextCount = baseMessages.length + 1;
      const title = convObj?.title || promptText.slice(0, 60);
      await updateConversationSummary(firebaseUser.uid, convId, {
        title,
        messageCount: nextCount,
        lastMessagePreview: finalContent.replace(/[#*`]/g, '').slice(0, 220),
        model: selectedModel,
      });
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                title,
                messageCount: nextCount,
                lastMessagePreview: finalContent.replace(/[#*`]/g, '').slice(0, 220),
                updatedAtMs: Date.now(),
              }
            : c
        )
      );

      await handleUsageRecorded(activeTool.id, selectedModel, promptText.length, finalContent.length);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempAssistantId ? { ...m, isStreaming: false } : m))
        );
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
        setChatError(err instanceof Error ? err.message : 'Unable to generate response.');
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleSendMessage = async (text: string) => {
    if (!firebaseUser || !profile) return;
    if (profile.disabled) {
      setChatError('Your account is currently suspended. Please contact Pycode AI Solutions support.');
      return;
    }
    if (remainingQuota <= 0) {
      setChatError('You have reached your daily request limit. It resets automatically tomorrow.');
      return;
    }

    setChatError(null);
    let convId = activeConversationId;
    if (!convId) {
      try {
        const created = await createConversation(
          firebaseUser.uid,
          text.slice(0, 60),
          activeTool.id,
          selectedModel
        );
        convId = created.id;
        setActiveConversationId(created.id);
        setConversations((prev) => [created, ...prev]);
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Could not create conversation.');
        return;
      }
    }

    const priorHistory = [...messages];
    try {
      const savedUser = await saveMessage(firebaseUser.uid, convId, {
        role: 'user',
        content: text,
        toolId: activeTool.id,
        model: selectedModel,
      });
      const updatedBase = [...priorHistory, savedUser];
      setMessages(updatedBase);
      await runAssistantTurn(text, priorHistory, convId, updatedBase);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Could not save your message.');
    }
  };

  const handleRegenerate = async () => {
    if (!activeConversationId || isStreaming) return;
    const lastUserIdx = (() => {
      for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i].role === 'user') return i;
      }
      return -1;
    })();
    if (lastUserIdx === -1) return;
    const lastUserMsg = messages[lastUserIdx];
    const priorHistory = messages.slice(0, lastUserIdx);
    const baseMessages = messages.slice(0, lastUserIdx + 1);
    await runAssistantTurn(lastUserMsg.content, priorHistory, activeConversationId, baseMessages);
  };

  const handleRenameConversation = async (id: string, title: string) => {
    if (!firebaseUser) return;
    await renameOrPinConversation(firebaseUser.uid, id, { title });
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
  };

  const handleTogglePin = async (id: string, pinned: boolean) => {
    if (!firebaseUser) return;
    await renameOrPinConversation(firebaseUser.uid, id, { pinned });
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, pinned } : c)));
  };

  const handleDeleteConversation = async (id: string) => {
    if (!firebaseUser) return;
    await deleteConversationWithMessages(firebaseUser.uid, id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
      setMessages([]);
    }
  };

  // Loading Splash
  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-[#090d18] gap-4">
        <BrandLogoMark size={52} />
        <p className="font-display text-sm font-medium text-slate-500 dark:text-slate-400">
          Loading {APP_BRAND.name}...
        </p>
      </div>
    );
  }

  // Unauthenticated Landing
  if (!firebaseUser || !profile) {
    return (
      <ErrorBoundary>
        <AuthScreen
          onSignIn={() => void handleSignIn()}
          signingIn={signingIn}
          error={authError}
          theme={theme}
          onToggleTheme={() => handleToggleTheme()}
        />
      </ErrorBoundary>
    );
  }

  const activeAnnouncement = announcements.find((a) => !dismissedAnnIds.includes(a.id));

  const primaryNavItems: Array<{ id: AppView; label: string; icon: React.ReactNode }> = [
    { id: 'chat', label: 'Chat', icon: <MessageSquare className="w-5 h-5" /> },
    { id: 'tools', label: 'Tools', icon: <LayoutGrid className="w-5 h-5" /> },
    { id: 'documents', label: 'PDF Lab', icon: <FileText className="w-5 h-5" /> },
    { id: 'history', label: 'History', icon: <History className="w-5 h-5" /> },
    { id: 'profile', label: 'Account', icon: <UserIcon className="w-5 h-5" /> },
  ];

  const sidebarSecondary: Array<{ id: AppView; label: string; icon: React.ReactNode }> = [
    { id: 'images', label: 'Image Studio', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'about', label: 'About Pycode', icon: <Info className="w-4 h-4" /> },
    ...(isAdmin ? [{ id: 'admin' as AppView, label: 'Admin Console', icon: <Shield className="w-4 h-4" /> }] : []),
  ];

  return (
    <ErrorBoundary>
      <div className="h-[100dvh] flex bg-slate-50 dark:bg-[#090d18] text-slate-900 dark:text-slate-100 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0b1020]">
          <div className="h-16 px-4 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800/80">
            <BrandLogoMark size={28} />
            <span className="font-display text-base font-bold tracking-tight whitespace-nowrap">
              {APP_BRAND.name}
            </span>
          </div>

          <div className="p-3">
            <button
              type="button"
              onClick={() => handleNewChat('general-chat')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white pycode-gradient hover:opacity-95 transition min-h-[42px]"
            >
              <Plus className="w-4 h-4" />
              <span>New chat</span>
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 space-y-5 py-2" aria-label="Primary navigation">
            <div className="space-y-1">
              {primaryNavItems.map((item) => {
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition min-h-[40px] ${
                      active
                        ? 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1 pt-3 border-t border-slate-200 dark:border-slate-800/80">
              {sidebarSecondary.map((item) => {
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[38px] ${
                      active
                        ? 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {conversations.length > 0 && (
              <div className="space-y-1.5 pt-3 border-t border-slate-200 dark:border-slate-800/80">
                <p className="px-3 text-xs font-medium text-slate-400">Recent chats</p>
                {conversations.slice(0, 5).map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => void handleSelectConversation(conv)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs truncate transition min-h-[36px] ${
                      activeConversationId === conv.id && view === 'chat'
                        ? 'bg-slate-200/70 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    {conv.title}
                  </button>
                ))}
              </div>
            )}
          </nav>

          <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
            <PWAInstallButton className="w-full" />
            <div className="flex items-center justify-between gap-2 px-1">
              <button
                type="button"
                onClick={() => setView('profile')}
                className="flex items-center gap-2.5 min-w-0 text-left"
              >
                <div className="w-8 h-8 rounded-lg pycode-gradient text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {profile.displayName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{profile.displayName}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize tabular-nums">
                    {profile.plan} · {remainingQuota} left
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleToggleTheme()}
                aria-label="Toggle color theme"
                className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Compact Mobile Header (<= 52px to respect 15% mobile sticky cap alongside bottom bar) */}
          <header className="lg:hidden shrink-0 h-13 px-3 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0b1020]/90 backdrop-blur-md pt-safe">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <Menu className="w-5 h-5" />
              </button>
              <BrandLogoMark size={24} />
              <span className="font-display text-sm font-bold tracking-tight whitespace-nowrap truncate">
                {APP_BRAND.name}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => handleToggleTheme()}
                aria-label="Toggle color theme"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </header>

          {/* Optional Active Announcement Banner */}
          {activeAnnouncement && (
            <div className="shrink-0 bg-indigo-500/10 border-b border-indigo-500/20 px-4 py-2 flex items-center justify-between gap-3 text-xs">
              <p className="text-indigo-900 dark:text-indigo-200 truncate">
                <strong className="font-semibold">{activeAnnouncement.title}:</strong> {activeAnnouncement.body}
              </p>
              <button
                type="button"
                onClick={() => setDismissedAnnIds((prev) => [...prev, activeAnnouncement.id])}
                aria-label="Dismiss announcement"
                className="text-indigo-700 dark:text-indigo-300 shrink-0 p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Active View Canvas */}
          <main className="flex-1 min-h-0 overflow-y-auto pb-16 lg:pb-0">
            {view === 'chat' && (
              <ChatWorkspace
                activeTool={activeTool}
                messages={messages}
                loadingMessages={loadingMessages}
                isStreaming={isStreaming}
                selectedModel={selectedModel}
                onSelectModel={setSelectedModel}
                onSendMessage={handleSendMessage}
                onStopStreaming={() => abortControllerRef.current?.abort()}
                onRegenerate={handleRegenerate}
                onNewChat={() => handleNewChat(activeTool.id)}
                geminiConfigured={capabilities.geminiConfigured}
                remainingQuota={remainingQuota}
                error={chatError}
                onDismissError={() => setChatError(null)}
              />
            )}
            {view === 'tools' && (
              <ToolsHub
                tools={availableTools}
                imageGenConfigured={capabilities.imageGenConfigured}
                onSelectTool={handleSelectTool}
              />
            )}
            {view === 'documents' && (
              <PdfWorkspace
                maxUploadMb={capabilities.maxPdfUploadMb}
                selectedModel={selectedModel}
                geminiConfigured={capabilities.geminiConfigured}
                onUsageRecorded={handleUsageRecorded}
              />
            )}
            {view === 'images' && (
              <ImageStudio
                imageGenConfigured={capabilities.imageGenConfigured}
                imageGenProvider={capabilities.imageGenProvider}
                imageGenModel={capabilities.imageGenModel}
                onUsageRecorded={handleUsageRecorded}
              />
            )}
            {view === 'history' && (
              <HistoryView
                conversations={conversations}
                loading={loadingConversations}
                activeConversationId={activeConversationId}
                onSelectConversation={(c) => void handleSelectConversation(c)}
                onNewChat={() => handleNewChat('general-chat')}
                onRename={handleRenameConversation}
                onTogglePin={handleTogglePin}
                onDelete={handleDeleteConversation}
              />
            )}
            {(view === 'profile' || view === 'settings') && (
              <ProfileSettingsView
                mode={view}
                profile={profile}
                email={userEmail}
                isAdmin={isAdmin}
                theme={theme}
                onToggleTheme={handleToggleTheme}
                onSaveProfile={handleSaveProfile}
                onSignOut={() => void handleSignOut()}
                onOpenLegal={(target) => setView(target)}
              />
            )}
            {view === 'about' && <AboutView />}
            {(view === 'privacy' || view === 'terms') && <LegalView type={view} />}
            {view === 'admin' && isAdmin && (
              <AdminConsole
                adminUid={firebaseUser.uid}
                onAnnouncementsChanged={() => refreshAnnouncements(isAdmin)}
                onToolsChanged={() => refreshTools(isAdmin)}
              />
            )}
          </main>

          {/* Mobile Fixed Bottom Navigation (5 tabs, compact 56px height) */}
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 pb-safe bg-white/95 dark:bg-[#0b1020]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-5 items-center"
          >
            {primaryNavItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition ${
                    active
                      ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {item.icon}
                  <span className="text-[10px] leading-none">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 w-72 max-w-[82vw] bg-white dark:bg-[#0b1020] h-full flex flex-col border-r border-slate-200 dark:border-slate-800 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BrandLogoMark size={26} />
                  <span className="font-display font-bold">{APP_BRAND.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-1 flex-1 overflow-y-auto">
                {sidebarSecondary.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium min-h-[44px] ${
                      view === item.id
                        ? 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-300'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setView('privacy');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 text-xs text-slate-500 min-h-[40px]"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setView('terms');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 text-xs text-slate-500 min-h-[40px]"
                >
                  Terms of Service
                </button>
              </div>
              <PWAInstallButton className="w-full" />
            </div>
          </div>
        )}

        {/* Onboarding Modal for first-time users */}
        {!profile.onboardingCompleted && (
          <OnboardingModal
            displayName={profile.displayName}
            initialTheme={theme}
            initialModel={selectedModel}
            onComplete={handleCompleteOnboarding}
          />
        )}

        {/* Offline Banner */}
        {!isOnline && (
          <div className="fixed bottom-16 lg:bottom-4 left-4 right-4 sm:right-auto z-50 rounded-xl bg-amber-600 text-white px-4 py-2.5 text-xs font-medium flex items-center gap-2 shadow-lg">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>Offline mode — cached workspace available. Reconnect to send new AI prompts.</span>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
