import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import type { LogEntry, LogEventType, LogType } from '../types';

const LOGS_COLLECTION = 'logs';
const SUPPORTED_TYPES: LogType[] = ['info', 'success', 'warning', 'error'];
const EVENT_TYPES = new Set<string>([
  'lead_detected',
  'noise_ignored',
  'reply_sent',
  'reply_failed',
]);

function normalizeTimestamp(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return value.toDate().toISOString().substring(11, 23);
  }

  if (typeof value === 'string') {
    return value.length >= 23 ? value.substring(11, 23) : value;
  }

  return new Date().toISOString().substring(11, 23);
}

export function subscribeToLogs(callback: (logs: LogEntry[]) => void) {
  if (!db) {
    callback([]);
    return () => {};
  }

  const logQuery = query(collection(db, LOGS_COLLECTION), orderBy('createdAt', 'desc'), limit(100));

  return onSnapshot(logQuery, (snapshot) => {
    const logs = snapshot.docs.map((document) => {
      const data = document.data();
      const type = SUPPORTED_TYPES.includes(data.type as LogType) ? (data.type as LogType) : 'info';

      const rawEvent = data.eventType;
      const eventType =
        typeof rawEvent === 'string' && EVENT_TYPES.has(rawEvent)
          ? (rawEvent as LogEventType)
          : undefined;

      return {
        id: document.id,
        timestamp: normalizeTimestamp(data.timestamp ?? data.createdAt),
        type,
        message: String(data.message ?? ''),
        details: data.details ? String(data.details) : undefined,
        group: data.group ? String(data.group) : undefined,
        sender: data.sender ? String(data.sender) : undefined,
        eventType,
      } satisfies LogEntry;
    });

    callback(logs);
  });
}
