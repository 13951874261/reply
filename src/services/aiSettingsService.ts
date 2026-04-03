import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { AiEngineSettings } from '../types';

const COLLECTION = 'settings';
const DOC_ID = 'ai';

export const DEFAULT_AI_ENGINE: AiEngineSettings = {
  modelId: '',
  temperature: 0.4,
  textPrompt: '分析这段话是否包含软件需求。内容：{content}',
  imagePrompt:
    '识别图中软件开发需求并总结成文。重点提取：平台类型、核心功能、设计风格。',
  chatSummaryPrompt:
    '提取此聊天记录中的核心软件开发诉求：{content}。过滤无关噪音，仅输出结构化需求。',
  replyTemplate:
    '收到需求。我们技术团队在{domain}领域具备成熟的研发交付能力。请问该项目是否具备详尽的PRD文档或UI原型？',
};

function normalize(data: Record<string, unknown> | undefined): AiEngineSettings {
  const t = data?.temperature;
  return {
    modelId: typeof data?.modelId === 'string' ? data.modelId : DEFAULT_AI_ENGINE.modelId,
    temperature: typeof t === 'number' && !Number.isNaN(t) ? t : DEFAULT_AI_ENGINE.temperature,
    textPrompt: typeof data?.textPrompt === 'string' ? data.textPrompt : DEFAULT_AI_ENGINE.textPrompt,
    imagePrompt: typeof data?.imagePrompt === 'string' ? data.imagePrompt : DEFAULT_AI_ENGINE.imagePrompt,
    chatSummaryPrompt:
      typeof data?.chatSummaryPrompt === 'string'
        ? data.chatSummaryPrompt
        : DEFAULT_AI_ENGINE.chatSummaryPrompt,
    replyTemplate:
      typeof data?.replyTemplate === 'string' ? data.replyTemplate : DEFAULT_AI_ENGINE.replyTemplate,
  };
}

export function subscribeAiSettings(
  callback: (settings: AiEngineSettings | null) => void,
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

export async function saveAiSettings(settings: AiEngineSettings): Promise<void> {
  if (!db) {
    throw new Error('Firebase 未初始化');
  }
  await setDoc(
    doc(db, COLLECTION, DOC_ID),
    {
      modelId: settings.modelId,
      temperature: settings.temperature,
      textPrompt: settings.textPrompt,
      imagePrompt: settings.imagePrompt,
      chatSummaryPrompt: settings.chatSummaryPrompt,
      replyTemplate: settings.replyTemplate,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}
