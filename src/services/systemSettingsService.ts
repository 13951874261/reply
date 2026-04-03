import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { SystemAutomationSettings } from '../types';

const COLLECTION = 'settings';
const DOC_ID = 'system';

export const DEFAULT_SYSTEM_AUTOMATION: SystemAutomationSettings = {
  minReplyDelaySec: 3,
  maxReplyDelaySec: 8,
  webhookUrl: '',
  sendAlertOnError: true,
  sendLeadToWebhook: true,
  lockResolution800x600: false,
  rdpDisconnectGuard: false,
};

function normalize(data: Record<string, unknown> | undefined): SystemAutomationSettings {
  const d = data ?? {};
  const min = d.minReplyDelaySec;
  const max = d.maxReplyDelaySec;
  return {
    minReplyDelaySec: typeof min === 'number' && !Number.isNaN(min) ? min : DEFAULT_SYSTEM_AUTOMATION.minReplyDelaySec,
    maxReplyDelaySec: typeof max === 'number' && !Number.isNaN(max) ? max : DEFAULT_SYSTEM_AUTOMATION.maxReplyDelaySec,
    webhookUrl: typeof d.webhookUrl === 'string' ? d.webhookUrl : '',
    sendAlertOnError: typeof d.sendAlertOnError === 'boolean' ? d.sendAlertOnError : DEFAULT_SYSTEM_AUTOMATION.sendAlertOnError,
    sendLeadToWebhook:
      typeof d.sendLeadToWebhook === 'boolean' ? d.sendLeadToWebhook : DEFAULT_SYSTEM_AUTOMATION.sendLeadToWebhook,
    lockResolution800x600:
      typeof d.lockResolution800x600 === 'boolean'
        ? d.lockResolution800x600
        : DEFAULT_SYSTEM_AUTOMATION.lockResolution800x600,
    rdpDisconnectGuard:
      typeof d.rdpDisconnectGuard === 'boolean'
        ? d.rdpDisconnectGuard
        : DEFAULT_SYSTEM_AUTOMATION.rdpDisconnectGuard,
  };
}

export function subscribeSystemSettings(
  callback: (settings: SystemAutomationSettings | null) => void,
): () => void {
  if (!db) {
    callback(null);
    return () => {};
  }

  return onSnapshot(doc(db, COLLECTION, DOC_ID), (snapshot) => {
    if (!snapshot.exists()) {
      callback(null);
      return;
    }
    callback(normalize(snapshot.data() as Record<string, unknown>));
  });
}

export async function saveSystemSettings(settings: SystemAutomationSettings): Promise<void> {
  if (!db) {
    throw new Error('Firebase 未初始化');
  }
  await setDoc(
    doc(db, COLLECTION, DOC_ID),
    {
      minReplyDelaySec: settings.minReplyDelaySec,
      maxReplyDelaySec: settings.maxReplyDelaySec,
      webhookUrl: settings.webhookUrl,
      sendAlertOnError: settings.sendAlertOnError,
      sendLeadToWebhook: settings.sendLeadToWebhook,
      lockResolution800x600: settings.lockResolution800x600,
      rdpDisconnectGuard: settings.rdpDisconnectGuard,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}
