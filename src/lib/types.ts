export type ThemeMode = 'dark' | 'light';

export type GeminiModelId = 'gemini-helium' | 'gemini-4-neon' | 'gemini-4-carbon';

export type ToolCategory =
  | 'chat'
  | 'writing'
  | 'coding'
  | 'learning'
  | 'documents'
  | 'business'
  | 'creative';

export type AppView =
  | 'chat'
  | 'tools'
  | 'documents'
  | 'images'
  | 'history'
  | 'profile'
  | 'settings'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'admin';

export type UserRole = 'user' | 'admin';
export type UserPlan = 'free' | 'pro' | 'enterprise';

export interface ToolDefinition {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  category: ToolCategory;
  defaultModel: GeminiModelId;
  promptPlaceholder: string;
  quickPrompts: string[];
  systemInstruction: string;
  iconName: string;
  routeView: 'chat' | 'documents' | 'images';
  requiresImageService?: boolean;
}

export interface ToolOverrideRecord {
  toolId: string;
  title: string;
  description: string;
  category: ToolCategory;
  enabled: boolean;
  sortOrder: number;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  photoURL?: string;
  theme: 'dark' | 'light' | 'system';
  preferredModel: GeminiModelId;
  onboardingCompleted: boolean;
  role: UserRole;
  plan: UserPlan;
  dailyUsed: number;
  dailyLimit: number;
  lastUsageDate: string;
  disabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConversationRecord {
  id: string;
  ownerId: string;
  title: string;
  toolId: string;
  model: GeminiModelId;
  pinned: boolean;
  messageCount: number;
  lastMessagePreview: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedAtMs?: number;
}

export interface ChatMessageRecord {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  toolId: string;
  model: GeminiModelId;
  createdAt?: unknown;
  createdAtMs?: number;
  isStreaming?: boolean;
  error?: string;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  body: string;
  type: 'info' | 'release' | 'maintenance';
  active: boolean;
  authorId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UsageLogRecord {
  id: string;
  userId: string;
  toolId: string;
  model: string;
  promptChars: number;
  responseChars: number;
  createdAt?: unknown;
}

export interface ServerCapabilities {
  geminiConfigured: boolean;
  imageGenConfigured: boolean;
  imageGenProvider?: 'openrouter' | 'gemini' | 'pollinations' | 'none';
  imageGenModel: string;
  maxPdfUploadMb: number;
  rateLimitMax: number;
  rateLimitWindowMs: number;
  models: Array<{
    id: GeminiModelId;
    label: string;
    description: string;
    tier: 'standard' | 'paid';
  }>;
  appVersion: string;
}
