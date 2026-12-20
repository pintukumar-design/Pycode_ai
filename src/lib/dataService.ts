import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AnnouncementRecord,
  ChatMessageRecord,
  ConversationRecord,
  GeminiModelId,
  ToolCategory,
  ToolOverrideRecord,
  UsageLogRecord,
  UserPlan,
  UserProfileRecord,
  UserRole,
} from './types';

function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function clampStr(val: string, max: number, fallback = ''): string {
  const cleaned = (val || fallback).trim();
  return cleaned.slice(0, max);
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    const s = (val as { seconds?: number }).seconds;
    if (typeof s === 'number') return s * 1000;
  }
  return Date.now();
}

export async function ensureUserProfile(user: User): Promise<{
  profile: UserProfileRecord;
  email: string;
}> {
  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/account`;
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'account');

  let profile: UserProfileRecord;
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const displayName = clampStr(user.displayName || user.email?.split('@')[0] || 'PYCODE User', 80, 'PYCODE User');
      const photoURL = user.photoURL ? clampStr(user.photoURL, 500) : '';
      const today = getTodayDateKey();
      const createPayload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        ...(photoURL ? { photoURL } : {}),
        theme: 'dark',
        preferredModel: 'gemini-helium',
        onboardingCompleted: false,
        role: 'user',
        plan: 'free',
        dailyUsed: 0,
        dailyLimit: 500,
        lastUsageDate: today,
        disabled: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, createPayload);
      profile = {
        uid: user.uid,
        displayName,
        ...(photoURL ? { photoURL } : {}),
        theme: 'dark',
        preferredModel: 'gemini-helium',
        onboardingCompleted: false,
        role: 'user',
        plan: 'free',
        dailyUsed: 0,
        dailyLimit: 500,
        lastUsageDate: today,
        disabled: false,
      };
    } else {
      profile = snap.data() as UserProfileRecord;
      if (profile.plan === 'free' && !profile.disabled && profile.dailyLimit < 500) {
        try {
          await updateDoc(userRef, {
            dailyLimit: 500,
            updatedAt: serverTimestamp(),
          });
          profile = { ...profile, dailyLimit: 500 };
        } catch {
          // Keep existing profile if rules haven't finished propagating
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  let email = user.email || '';
  try {
    const privSnap = await getDoc(privateRef);
    if (!privSnap.exists() && email) {
      await setDoc(privateRef, {
        uid: user.uid,
        email: clampStr(email, 180),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (privSnap.exists()) {
      email = String(privSnap.data().email || email);
    }
  } catch (error) {
    // Do not hard-block app boot if private doc read races; surface structured log
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  return { profile, email };
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<Pick<UserProfileRecord, 'displayName' | 'photoURL' | 'theme' | 'preferredModel' | 'onboardingCompleted'>>
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.displayName !== undefined) {
    payload.displayName = clampStr(updates.displayName, 80, 'PYCODE User');
  }
  if (updates.photoURL !== undefined) {
    payload.photoURL = clampStr(updates.photoURL, 500);
  }
  if (updates.theme !== undefined) payload.theme = updates.theme;
  if (updates.preferredModel !== undefined) payload.preferredModel = updates.preferredModel;
  if (updates.onboardingCompleted !== undefined) payload.onboardingCompleted = updates.onboardingCompleted;

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function checkIsAdminRecord(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------
// Conversations & Messages
// ------------------------------------------------------------------
export async function fetchConversations(uid: string): Promise<ConversationRecord[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Omit<ConversationRecord, 'id' | 'updatedAtMs'>;
      return {
        id: d.id,
        ...data,
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createConversation(
  uid: string,
  title: string,
  toolId: string,
  model: GeminiModelId
): Promise<ConversationRecord> {
  const id = makeSafeId('conv');
  const path = `users/${uid}/conversations/${id}`;
  const safeTitle = clampStr(title, 160, 'New conversation');
  try {
    await setDoc(doc(db, 'users', uid, 'conversations', id), {
      ownerId: uid,
      title: safeTitle,
      toolId: clampStr(toolId, 64, 'general-chat'),
      model,
      pinned: false,
      messageCount: 0,
      lastMessagePreview: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      ownerId: uid,
      title: safeTitle,
      toolId,
      model,
      pinned: false,
      messageCount: 0,
      lastMessagePreview: '',
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateConversationSummary(
  uid: string,
  conversationId: string,
  data: {
    title: string;
    messageCount: number;
    lastMessagePreview: string;
    model: GeminiModelId;
  }
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), {
      title: clampStr(data.title, 160, 'Conversation'),
      messageCount: Math.min(5000, Math.max(0, Math.floor(data.messageCount))),
      lastMessagePreview: clampStr(data.lastMessagePreview, 240),
      model: data.model,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameOrPinConversation(
  uid: string,
  conversationId: string,
  data: { title?: string; pinned?: boolean; model?: GeminiModelId }
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.title !== undefined) payload.title = clampStr(data.title, 160, 'Conversation');
  if (data.pinned !== undefined) payload.pinned = data.pinned;
  if (data.model !== undefined) payload.model = data.model;
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversationWithMessages(
  uid: string,
  conversationId: string
): Promise<void> {
  const convPath = `users/${uid}/conversations/${conversationId}`;
  try {
    const msgsQuery = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const msgsSnap = await getDocs(msgsQuery);
    await Promise.all(msgsSnap.docs.map((m) => deleteDoc(m.ref)));
    await deleteDoc(doc(db, 'users', uid, 'conversations', conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, convPath);
  }
}

export async function fetchMessages(
  uid: string,
  conversationId: string
): Promise<ChatMessageRecord[]> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Omit<ChatMessageRecord, 'id' | 'createdAtMs'>;
      return {
        id: d.id,
        ...data,
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMessage(
  uid: string,
  conversationId: string,
  msg: {
    role: 'user' | 'assistant';
    content: string;
    toolId: string;
    model: GeminiModelId;
  }
): Promise<ChatMessageRecord> {
  const id = makeSafeId('msg');
  const path = `users/${uid}/conversations/${conversationId}/messages/${id}`;
  const safeContent = clampStr(msg.content, 30_000, ' ');
  try {
    await setDoc(doc(db, 'users', uid, 'conversations', conversationId, 'messages', id), {
      ownerId: uid,
      conversationId,
      role: msg.role,
      content: safeContent,
      toolId: clampStr(msg.toolId, 64, 'general-chat'),
      model: msg.model,
      createdAt: serverTimestamp(),
    });
    return {
      id,
      ownerId: uid,
      conversationId,
      role: msg.role,
      content: safeContent,
      toolId: msg.toolId,
      model: msg.model,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ------------------------------------------------------------------
// Usage Counter & Immutable Audit Log
// ------------------------------------------------------------------
export async function recordUsage(
  uid: string,
  profile: UserProfileRecord,
  toolId: string,
  model: string,
  promptChars: number,
  responseChars: number
): Promise<{ dailyUsed: number; lastUsageDate: string }> {
  const today = getTodayDateKey();
  const isNewDay = today > profile.lastUsageDate;
  const nextUsed = isNewDay ? 1 : profile.dailyUsed + 1;

  if (nextUsed <= profile.dailyLimit) {
    try {
      await updateDoc(doc(db, 'users', uid), {
        dailyUsed: nextUsed,
        lastUsageDate: today,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  }

  const logId = makeSafeId('log');
  try {
    await setDoc(doc(db, 'usageLogs', logId), {
      userId: uid,
      toolId: clampStr(toolId, 64, 'general-chat'),
      model: clampStr(model, 64, 'gemini-helium'),
      promptChars: Math.max(0, Math.min(500_000, Math.floor(promptChars))),
      responseChars: Math.max(0, Math.min(500_000, Math.floor(responseChars))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `usageLogs/${logId}`);
  }

  return { dailyUsed: nextUsed, lastUsageDate: today };
}

export async function fetchUserUsageLogs(uid: string): Promise<UsageLogRecord[]> {
  try {
    const q = query(
      collection(db, 'usageLogs'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UsageLogRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'usageLogs');
  }
}

// ------------------------------------------------------------------
// Public-for-Auth Catalog & Announcements
// ------------------------------------------------------------------
export async function fetchToolOverrides(isAdmin: boolean): Promise<ToolOverrideRecord[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'tools'), limit(50))
      : query(collection(db, 'tools'), where('enabled', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ToolOverrideRecord);
  } catch {
    return [];
  }
}

export async function fetchAnnouncements(isAdmin: boolean): Promise<AnnouncementRecord[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(20))
      : query(collection(db, 'announcements'), where('active', '==', true), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AnnouncementRecord, 'id'>) }));
  } catch {
    return [];
  }
}

// ------------------------------------------------------------------
// Admin Operations
// ------------------------------------------------------------------
export async function fetchAllUsersAdmin(): Promise<UserProfileRecord[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfileRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserAdmin(
  targetUid: string,
  updates: Partial<{ role: UserRole; plan: UserPlan; dailyLimit: number; dailyUsed: number; disabled: boolean }>
): Promise<void> {
  const path = `users/${targetUid}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.role !== undefined) payload.role = updates.role;
  if (updates.plan !== undefined) payload.plan = updates.plan;
  if (updates.dailyLimit !== undefined) payload.dailyLimit = Math.max(0, Math.min(100_000, Math.floor(updates.dailyLimit)));
  if (updates.dailyUsed !== undefined) payload.dailyUsed = Math.max(0, Math.min(100_000, Math.floor(updates.dailyUsed)));
  if (updates.disabled !== undefined) payload.disabled = updates.disabled;
  try {
    await updateDoc(doc(db, 'users', targetUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertToolOverrideAdmin(
  adminUid: string,
  tool: {
    toolId: string;
    title: string;
    description: string;
    category: ToolCategory;
    enabled: boolean;
    sortOrder: number;
  }
): Promise<void> {
  const path = `tools/${tool.toolId}`;
  try {
    const ref = doc(db, 'tools', tool.toolId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        title: clampStr(tool.title, 80),
        description: clampStr(tool.description, 300),
        category: tool.category,
        enabled: tool.enabled,
        sortOrder: Math.max(0, Math.min(1000, Math.floor(tool.sortOrder))),
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        toolId: tool.toolId,
        title: clampStr(tool.title, 80),
        description: clampStr(tool.description, 300),
        category: tool.category,
        enabled: tool.enabled,
        sortOrder: Math.max(0, Math.min(1000, Math.floor(tool.sortOrder))),
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createAnnouncementAdmin(
  adminUid: string,
  data: { title: string; body: string; type: 'info' | 'release' | 'maintenance'; active: boolean }
): Promise<string> {
  const id = makeSafeId('ann');
  const path = `announcements/${id}`;
  try {
    await setDoc(doc(db, 'announcements', id), {
      title: clampStr(data.title, 120),
      body: clampStr(data.body, 800),
      type: data.type,
      active: data.active,
      authorId: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleAnnouncementAdmin(id: string, active: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'announcements', id), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `announcements/${id}`);
  }
}

export async function deleteAnnouncementAdmin(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
  }
}

export async function fetchUsageLogsAdmin(): Promise<UsageLogRecord[]> {
  try {
    const q = query(collection(db, 'usageLogs'), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UsageLogRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'usageLogs');
  }
}
