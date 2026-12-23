import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { NoteCategory, NoteRecord, QaItem } from './types';
import { clampNoteFields } from './utils/noteUtils';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, 64);
}

function timestampToMs(val: unknown): number {
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export interface SaveNoteInput {
  id?: string;
  title: string;
  category: NoteCategory;
  contentHtml: string;
  sourceFileName: string;
  summary: string;
  keyPoints: string[];
  qaItems: QaItem[];
}

export async function fetchCloudNotes(userId: string): Promise<NoteRecord[]> {
  const notesPath = `users/${userId}/notes`;
  try {
    const q = query(collection(db, notesPath), orderBy('updatedAt', 'desc'), limit(100));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((snap) => {
      const data = snap.data();
      return {
        id: snap.id,
        ownerId: String(data.ownerId ?? userId),
        title: String(data.title ?? 'Untitled Note'),
        category: (data.category ?? 'General') as NoteCategory,
        contentHtml: String(data.contentHtml ?? ''),
        contentText: String(data.contentText ?? ''),
        sourceFileName: String(data.sourceFileName ?? ''),
        summary: String(data.summary ?? ''),
        keyPoints: Array.isArray(data.keyPoints) ? data.keyPoints.map(String) : [],
        qaItems: Array.isArray(data.qaItems)
          ? data.qaItems.map((item) => ({
              question: String(item?.question ?? ''),
              answer: String(item?.answer ?? ''),
            }))
          : [],
        createdAt: timestampToMs(data.createdAt),
        updatedAt: timestampToMs(data.updatedAt),
        storage: 'cloud',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, notesPath);
  }
}

export async function saveCloudNote(userId: string, input: SaveNoteInput): Promise<NoteRecord> {
  const safe = clampNoteFields(input);
  const noteId = input.id && /^[a-zA-Z0-9_\-]+$/.test(input.id) ? input.id : generateSafeId('note');
  const notePath = `users/${userId}/notes/${noteId}`;
  const docRef = doc(db, 'users', userId, 'notes', noteId);

  try {
    if (input.id) {
      await updateDoc(docRef, {
        title: safe.title,
        category: safe.category,
        contentHtml: safe.contentHtml,
        contentText: safe.contentText,
        sourceFileName: safe.sourceFileName,
        summary: safe.summary,
        keyPoints: safe.keyPoints,
        qaItems: safe.qaItems,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: userId,
        title: safe.title,
        category: safe.category,
        contentHtml: safe.contentHtml,
        contentText: safe.contentText,
        sourceFileName: safe.sourceFileName,
        summary: safe.summary,
        keyPoints: safe.keyPoints,
        qaItems: safe.qaItems,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const now = Date.now();
    return {
      id: noteId,
      ownerId: userId,
      ...safe,
      createdAt: now,
      updatedAt: now,
      storage: 'cloud',
    };
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, notePath);
  }
}

export async function renameCloudNote(userId: string, noteId: string, newTitle: string): Promise<void> {
  const notePath = `users/${userId}/notes/${noteId}`;
  const trimmed = newTitle.trim().slice(0, 180) || 'Untitled Note';
  try {
    await updateDoc(doc(db, 'users', userId, 'notes', noteId), {
      title: trimmed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, notePath);
  }
}

export async function deleteCloudNote(userId: string, noteId: string): Promise<void> {
  const notePath = `users/${userId}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, notePath);
  }
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const messageId = generateSafeId('msg');
  const path = `contactMessages/${messageId}`;
  try {
    await setDoc(doc(db, 'contactMessages', messageId), {
      name: payload.name.trim().slice(0, 120),
      email: payload.email.trim().slice(0, 160),
      subject: payload.subject.trim().slice(0, 180),
      message: payload.message.trim().slice(0, 4000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// Local browser fallback storage for guest users before Google Sign-In
const LOCAL_STORAGE_KEY = 'noteconvert_ai_notes_v1';

export function loadLocalNotes(): NoteRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((n) => ({ ...n, storage: 'local' as const }));
  } catch {
    return [];
  }
}

function persistLocalNotes(notes: NoteRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function saveLocalNote(input: SaveNoteInput): NoteRecord {
  const existing = loadLocalNotes();
  const safe = clampNoteFields(input);
  const now = Date.now();
  const existingIdx = input.id ? existing.findIndex((n) => n.id === input.id) : -1;
  let saved: NoteRecord;

  if (existingIdx >= 0) {
    saved = {
      ...existing[existingIdx],
      ...safe,
      updatedAt: now,
      storage: 'local',
    };
    existing[existingIdx] = saved;
  } else {
    saved = {
      id: generateSafeId('local'),
      ownerId: 'local',
      ...safe,
      createdAt: now,
      updatedAt: now,
      storage: 'local',
    };
    existing.unshift(saved);
  }
  persistLocalNotes(existing);
  return saved;
}

export function renameLocalNote(noteId: string, newTitle: string): NoteRecord[] {
  const trimmed = newTitle.trim().slice(0, 180) || 'Untitled Note';
  const next = loadLocalNotes().map((n) =>
    n.id === noteId ? { ...n, title: trimmed, updatedAt: Date.now() } : n,
  );
  persistLocalNotes(next);
  return next;
}

export function deleteLocalNote(noteId: string): NoteRecord[] {
  const next = loadLocalNotes().filter((n) => n.id !== noteId);
  persistLocalNotes(next);
  return next;
}
