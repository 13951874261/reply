import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export type QuickReplySettings = {
  /** 生成回复的主提示词模板，允许占位符 */
  replyPromptTemplate: string;
  /** 可选的参考知识库（纯文本） */
  knowledgeBaseText: string;
  /** 默认是否包含上下文 */
  includeContextByDefault: boolean;
  /** 默认模型（允许为空，页面会按图片/文本策略兜底） */
  defaultModelId: string;
  /** 默认温度 */
  defaultTemperature: number;
};

const COLLECTION = 'settings';
const DOC_ID = 'quickReply';

export const DEFAULT_QUICK_REPLY_SETTINGS: QuickReplySettings = {
  replyPromptTemplate: [
    '你是销售/交付顾问，需要在微信群中快速回复客户需求。',
    '',
    '参考知识库：',
    '{kb}',
    '',
    '上下文（可为空）：',
    '{context}',
    '',
    '用户消息（可能是文字或图片描述）：',
    '{content}',
    '',
    '请输出一段可直接发送到微信的中文回复：',
    '- 语气专业、简洁、有行动建议',
    '- 如果需求不清晰，优先提出 2-4 个澄清问题',
    '- 不要输出多余解释，不要输出 markdown',
  ].join('\n'),
  knowledgeBaseText: '',
  includeContextByDefault: true,
  defaultModelId: '',
  defaultTemperature: 0.4,
};

function normalize(data: Record<string, unknown> | undefined): QuickReplySettings {
  const d = data ?? {};
  return {
    replyPromptTemplate:
      typeof d.replyPromptTemplate === 'string'
        ? d.replyPromptTemplate
        : DEFAULT_QUICK_REPLY_SETTINGS.replyPromptTemplate,
    knowledgeBaseText:
      typeof d.knowledgeBaseText === 'string' ? d.knowledgeBaseText : DEFAULT_QUICK_REPLY_SETTINGS.knowledgeBaseText,
    includeContextByDefault:
      typeof d.includeContextByDefault === 'boolean'
        ? d.includeContextByDefault
        : DEFAULT_QUICK_REPLY_SETTINGS.includeContextByDefault,
    defaultModelId:
      typeof d.defaultModelId === 'string' ? d.defaultModelId : DEFAULT_QUICK_REPLY_SETTINGS.defaultModelId,
    defaultTemperature:
      typeof d.defaultTemperature === 'number' && !Number.isNaN(d.defaultTemperature)
        ? d.defaultTemperature
        : DEFAULT_QUICK_REPLY_SETTINGS.defaultTemperature,
  };
}

export function subscribeQuickReplySettings(
  callback: (settings: QuickReplySettings | null) => void,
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

export async function saveQuickReplySettings(settings: QuickReplySettings): Promise<void> {
  if (!db) {
    throw new Error('Firebase 未初始化');
  }

  await setDoc(
    doc(db, COLLECTION, DOC_ID),
    {
      replyPromptTemplate: settings.replyPromptTemplate,
      knowledgeBaseText: settings.knowledgeBaseText,
      includeContextByDefault: settings.includeContextByDefault,
      defaultModelId: settings.defaultModelId,
      defaultTemperature: settings.defaultTemperature,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

