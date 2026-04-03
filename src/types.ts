export type RuleStatus = 'active' | 'paused';

export interface MonitorRule {
  id: string;
  groupName: string;
  senders: string[];
  status: RuleStatus;
  matches: number;
}

export type LogType = 'info' | 'success' | 'warning' | 'error';

/** 后端写入的可选结构化事件类型，用于 Dashboard 精准统计 */
export type LogEventType =
  | 'lead_detected'
  | 'noise_ignored'
  | 'reply_sent'
  | 'reply_failed';

export interface LogEntry {
  id: string;
  timestamp: string;
  type: LogType;
  message: string;
  details?: string;
  group?: string;
  sender?: string;
  eventType?: LogEventType;
}

/** Firestore `settings/ai` 文档字段 */
export interface AiEngineSettings {
  modelId: string;
  temperature: number;
  textPrompt: string;
  imagePrompt: string;
  chatSummaryPrompt: string;
  replyTemplate: string;
}

/** Firestore `settings/system` — 与 Python get_system_automation / 系统设置页一致 */
export interface SystemAutomationSettings {
  minReplyDelaySec: number;
  maxReplyDelaySec: number;
  webhookUrl: string;
  sendAlertOnError: boolean;
  sendLeadToWebhook: boolean;
  lockResolution800x600: boolean;
  rdpDisconnectGuard: boolean;
}
