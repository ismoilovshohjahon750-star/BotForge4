import {
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  DocumentReference,
  CollectionReference,
  UpdateData,
  disableNetwork,
  DocumentSnapshot
} from 'firebase/firestore';
import { db } from './firebase';

let primaryQuotaExhausted = false;

const withTimeout = <T>(promise: Promise<T>, timeoutMs = 12000): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('Firestore operation timed out')), timeoutMs)
    )
  ]);
};

const isQuotaError = (err: any): boolean => {
  const code = err?.code;
  const msg = err?.message || '';
  return (
    code === 'resource-exhausted' ||
    code === 8 ||
    msg.includes('resource-exhausted') ||
    msg.includes('Quota limit exceeded') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
};

export function markPrimaryQuotaExhausted() {
  primaryQuotaExhausted = true;
  try {
    disableNetwork(db).catch(() => {});
  } catch (_) {}
}

export const markFirestoreQuotaExhausted = markPrimaryQuotaExhausted;

export function isPrimaryQuotaExhausted() {
  return primaryQuotaExhausted;
}

export const isFirestoreQuotaExhausted = isPrimaryQuotaExhausted;

export async function safeGetDoc(docRef: DocumentReference): Promise<DocumentSnapshot | null> {
  if (primaryQuotaExhausted) return null;
  try {
    const snap = await withTimeout(getDoc(docRef), 12000);
    return snap;
  } catch (err: any) {
    if (isQuotaError(err)) {
      markPrimaryQuotaExhausted();
    }
    return null;
  }
}

export async function safeSetDoc(docRef: DocumentReference, data: any, options?: { merge?: boolean }) {
  if (primaryQuotaExhausted) return;
  try {
    await withTimeout(setDoc(docRef, data, options), 12000);
  } catch (err: any) {
    if (isQuotaError(err)) {
      markPrimaryQuotaExhausted();
    }
  }
}

export async function safeAddDoc(collRef: CollectionReference, data: any): Promise<DocumentReference> {
  if (primaryQuotaExhausted) {
    return ({ id: 'offline_' + Math.random().toString(36).substring(2, 9) } as unknown as DocumentReference);
  }
  try {
    const resultDoc = (await withTimeout(addDoc(collRef, data), 12000)) as DocumentReference;
    return resultDoc;
  } catch (err: any) {
    if (isQuotaError(err)) {
      markPrimaryQuotaExhausted();
    }
    return ({ id: 'offline_' + Math.random().toString(36).substring(2, 9) } as unknown as DocumentReference);
  }
}

export async function safeUpdateDoc(docRef: DocumentReference, data: UpdateData<any>) {
  if (primaryQuotaExhausted) return;
  try {
    await withTimeout(updateDoc(docRef, data), 12000);
  } catch (err: any) {
    if (isQuotaError(err)) {
      markPrimaryQuotaExhausted();
    }
  }
}

export async function safeDeleteDoc(docRef: DocumentReference) {
  if (primaryQuotaExhausted) return;
  try {
    await withTimeout(deleteDoc(docRef), 12000);
  } catch (err: any) {
    if (isQuotaError(err)) {
      markPrimaryQuotaExhausted();
    }
  }
}
