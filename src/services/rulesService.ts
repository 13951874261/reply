import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { MonitorRule, RuleStatus } from '../types';

const RULES_COLLECTION = 'rules';

export function subscribeToRules(callback: (rules: MonitorRule[]) => void) {
  if (!db) {
    callback([]);
    return () => {};
  }

  return onSnapshot(collection(db, RULES_COLLECTION), (snapshot) => {
    const rules = snapshot.docs.map((document) => {
      const data = document.data();
      return {
        id: document.id,
        groupName: String(data.groupName ?? ''),
        senders: Array.isArray(data.senders) ? data.senders.map(String) : [],
        status: data.status === 'paused' ? 'paused' : 'active',
        matches: typeof data.matches === 'number' ? data.matches : 0,
      } satisfies MonitorRule;
    });

    callback(rules);
  });
}

export async function addRule(rule: Omit<MonitorRule, 'id'>) {
  if (!db) {
    throw new Error('Firebase 未初始化');
  }

  return addDoc(collection(db, RULES_COLLECTION), {
    ...rule,
    createdAt: serverTimestamp(),
  });
}

export async function updateRuleStatus(id: string, status: RuleStatus) {
  if (!db) {
    throw new Error('Firebase 未初始化');
  }

  return updateDoc(doc(db, RULES_COLLECTION, id), { status });
}

export async function removeRule(id: string) {
  if (!db) {
    throw new Error('Firebase 未初始化');
  }

  return deleteDoc(doc(db, RULES_COLLECTION, id));
}
