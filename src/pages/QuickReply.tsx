import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Copy, Image as ImageIcon, Link2, RefreshCw, Save, SendHorizonal, ToggleLeft, ToggleRight } from 'lucide-react';
import { db } from '../firebase';
import { fetchLuminaModels, testAiMultimodal, testAiPrompt } from '../services/aiService';
import {
  DEFAULT_QUICK_REPLY_SETTINGS,
  saveQuickReplySettings,
  subscribeQuickReplySettings,
  type QuickReplySettings,
} from '../services/quickReplySettingsService';

function clampText(s: string, max: number) {
  return s.length > max ? s.slice(0, max) : s;
}

async function fileToDataUrl(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary);
  const mime = file.type || 'image/jpeg';
  return `data:${mime};base64,${b64}`;
}

async function compressImageToDataUrl(
  file: File,
  options?: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
    mimeType?: 'image/jpeg' | 'image/webp';
  },
): Promise<string> {
  const maxWidth = options?.maxWidth ?? 1280;
  const maxHeight = options?.maxHeight ?? 1280;
  const quality = options?.quality ?? 0.72;
  const mimeType = options?.mimeType ?? 'image/jpeg';

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`图片读取失败：${file.name}`));
      image.src = objectUrl;
    });

    const scale = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('浏览器不支持 canvas 2d');
    }
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL(mimeType, quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function fillTemplate(tpl: string, vars: Record<string, string>): string {
  let out = tpl;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

export function QuickReply() {
  const [models, setModels] = useState<{ id: string; owned_by?: string }[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState('');
  const [model, setModel] = useState('');
  const [temperature, setTemperature] = useState(0.4);

  const [settings, setSettings] = useState<QuickReplySettings>(DEFAULT_QUICK_REPLY_SETTINGS);
  const [includeContext, setIncludeContext] = useState(settings.includeContextByDefault);
  const [saveOk, setSaveOk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [contentText, setContentText] = useState('');
  const [contextText, setContextText] = useState('');
  const [imageFiles, setImageFiles] = useState<File[]>([]);

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState('');
  const [runError, setRunError] = useState('');
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!db) return;
    const unsub = subscribeQuickReplySettings((data) => {
      if (!data) return;
      setSettings(data);
      setIncludeContext(data.includeContextByDefault);
      setTemperature(data.defaultTemperature);
      if (data.defaultModelId) {
        setModel(data.defaultModelId);
      }
    });
    return () => unsub();
  }, []);

  const pickDefaultModel = (
    list: { id: string }[],
    candidates: string[],
    fallback: string[],
  ): string => {
    const all = [...candidates, ...fallback];
    for (const c of all) {
      const id = c.trim();
      if (!id) continue;
      if (list.some((m) => m.id === id)) return id;
    }
    return list[0]?.id ?? '';
  };

  const desiredDefaultModelForCurrentInput = (list: { id: string }[]): string => {
    // 需求：图片默认 103（或 gemini-2.5-flash）；文字默认 104、86
    if (imageFiles.length > 0) {
      return pickDefaultModel(list, ['103'], ['gemini-2.5-flash']);
    }
    return pickDefaultModel(list, ['104', '86'], ['gemini-2.5-flash']);
  };

  const loadModels = async () => {
    setModelsLoading(true);
    setModelsError('');
    try {
      const list = await fetchLuminaModels();
      setModels(list);
      if (!model) setModel(desiredDefaultModelForCurrentInput(list));
      if (list.length === 0) setModelsError('网关返回的模型列表为空');
    } catch (e) {
      setModelsError(e instanceof Error ? e.message : '加载模型列表失败');
      setModels([]);
    } finally {
      setModelsLoading(false);
    }
  };

  useEffect(() => {
    void loadModels();
  }, []);

  // 当用户第一次添加/清空图片时，如果当前还没手动选择模型（为空），自动选择更合适的默认模型
  useEffect(() => {
    if (model) return;
    if (models.length === 0) return;
    setModel(desiredDefaultModelForCurrentInput(models));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageFiles.length, models.length]);

  const promptPreview = useMemo(() => {
    const kb = clampText(settings.knowledgeBaseText.trim(), 4000);
    const ctx = includeContext ? clampText(contextText.trim(), 4000) : '';
    const content = clampText(contentText.trim(), 12000);
    return fillTemplate(settings.replyPromptTemplate, {
      kb,
      context: ctx,
      content,
    });
  }, [settings.replyPromptTemplate, settings.knowledgeBaseText, includeContext, contextText, contentText]);

  const handleSaveSettings = async () => {
    if (!db) {
      setSaveError('Firebase 未配置，无法保存');
      return;
    }
    setSaving(true);
    setSaveError('');
    setSaveOk(false);
    try {
      await saveQuickReplySettings({
        ...settings,
        includeContextByDefault: includeContext,
        defaultModelId: model.trim(),
        defaultTemperature: temperature,
      });
      setSaveOk(true);
      window.setTimeout(() => setSaveOk(false), 2500);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handlePickImages = () => {
    fileInputRef.current?.click();
  };

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next = Array.from(files).filter((f) => f.type.startsWith('image/'));
    setImageFiles((prev) => [...prev, ...next].slice(0, 4));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRun = async () => {
    if (!model.trim()) {
      setRunError('请先加载并选择模型');
      return;
    }
    const hasText = contentText.trim().length > 0;
    const hasImages = imageFiles.length > 0;
    if (!hasText && !hasImages) {
      setRunError('请粘贴文字或上传图片');
      return;
    }

    setRunning(true);
    setRunError('');
    setResult('');
    try {
      const prompt = promptPreview;
      if (hasImages) {
        // 先压缩再上传，避免网关 413（Content Too Large）
        const dataUrls = await Promise.all(
          imageFiles.map(async (f) => {
            if (f.size <= 600 * 1024) {
              return fileToDataUrl(f);
            }
            return compressImageToDataUrl(f, {
              maxWidth: 1280,
              maxHeight: 1280,
              quality: 0.72,
              mimeType: 'image/jpeg',
            });
          }),
        );
        const out = await testAiMultimodal(prompt, dataUrls, { model, temperature });
        setResult(out);
      } else {
        const out = await testAiPrompt(prompt, { model, temperature });
        setResult(out);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '生成失败';
      if (msg.includes('HTTP 413') || msg.includes('Content Too Large')) {
        setRunError(
          '图片过大导致网关拒绝（413）。已自动压缩后仍超限，请减少图片数量、裁剪关键区域或进一步降低分辨率后重试。',
        );
      } else {
        setRunError(msg);
      }
    } finally {
      setRunning(false);
    }
  };

  const handleCopy = async () => {
    const text = result.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setRunError('复制失败：浏览器未授予剪贴板权限');
    }
  };

  const handleOpenWeChat = () => {
    // 尝试唤起（不同系统/客户端可能无效）
    window.open('weixin://', '_blank');
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {!db && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
          Firebase 未配置：仍可使用生成回复，但自定义提示词/知识库不会保存到云端。
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">手动生成回复</h1>
          <p className="text-sm text-slate-500 mt-1">
            手动粘贴文字/上传图片 → AI 生成回复 → 一键复制 → 回到微信发送（可选包含上下文）
          </p>
        </div>
        <div className="flex items-center gap-3">
          {saveOk && <span className="text-sm text-emerald-600">已保存</span>}
          {saveError && <span className="text-sm text-rose-600 max-w-xs truncate">{saveError}</span>}
          <button
            type="button"
            onClick={() => void handleSaveSettings()}
            disabled={saving || !db}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors shadow-sm shadow-slate-900/10 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? '保存中…' : '保存配置'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                <Bot className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">输入</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label className="block text-sm font-medium text-slate-700">模型</label>
                  <button
                    type="button"
                    onClick={() => void loadModels()}
                    disabled={modelsLoading}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${modelsLoading ? 'animate-spin' : ''}`} />
                    刷新
                  </button>
                </div>
                <select
                  value={modelsLoading ? '' : model}
                  onChange={(e) => setModel(e.target.value)}
                  disabled={modelsLoading || (!modelsLoading && models.length === 0 && !model)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all disabled:opacity-60"
                >
                  {modelsLoading ? (
                    <option value="">正在拉取模型列表…</option>
                  ) : models.length === 0 && !model ? (
                    <option value="">无可选模型</option>
                  ) : (
                    models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.id}
                        {m.owned_by ? ` · ${m.owned_by}` : ''}
                      </option>
                    ))
                  )}
                </select>
                {modelsError && <p className="text-xs text-rose-600 mt-2">{modelsError}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">温度</label>
                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={temperature}
                    onChange={(e) => setTemperature(Number(e.target.value))}
                    className="w-full accent-slate-900"
                  />
                  <span className="text-sm font-medium text-slate-700 w-8">{temperature.toFixed(1)}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">用户消息（文字）</label>
                <textarea
                  value={contentText}
                  onChange={(e) => setContentText(e.target.value)}
                  rows={6}
                  placeholder="从微信复制粘贴内容到这里…"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all font-mono"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  {includeContext ? <ToggleRight className="w-5 h-5 text-emerald-600" /> : <ToggleLeft className="w-5 h-5 text-slate-400" />}
                  <button
                    type="button"
                    onClick={() => setIncludeContext((v) => !v)}
                    className="text-sm font-medium hover:underline"
                  >
                    {includeContext ? '包含上下文' : '不包含上下文'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handlePickImages}
                  className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  <ImageIcon className="w-4 h-4" />
                  上传图片（最多 4 张）
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFilesSelected(e.target.files)}
                />
              </div>

              {includeContext && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">上下文（可选）</label>
                  <textarea
                    value={contextText}
                    onChange={(e) => setContextText(e.target.value)}
                    rows={4}
                    placeholder="可粘贴聊天上下文（上一轮对话、你的补充信息等）…"
                    className="w-full bg-white border border-slate-200 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all font-mono"
                  />
                </div>
              )}

              {imageFiles.length > 0 && (
                <div className="text-sm text-slate-600">
                  已选择图片：{imageFiles.map((f) => f.name).join('、')}
                  <button
                    type="button"
                    className="ml-2 text-xs text-rose-600 hover:underline"
                    onClick={() => setImageFiles([])}
                  >
                    清空
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleRun()}
                  disabled={running}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-60"
                >
                  <SendHorizonal className="w-4 h-4" />
                  {running ? '生成中…' : '生成回复'}
                </button>
                <span className="text-xs text-slate-500">
                  图片模式会走多模态（直连 Lumina）；若网关不支持，将提示错误。
                </span>
              </div>

              {runError && (
                <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
                  {runError}
                </div>
              )}
            </div>
          </div>

          <div className="p-6 bg-slate-50/30">
            <div className="flex items-center gap-3 mb-4">
              <h3 className="text-sm font-semibold text-slate-900">提示词与知识库（可自定义）</h3>
              <span className="text-xs text-slate-500">占位符：{`{kb} {context} {content}`}</span>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-2">生成回复提示词模板</label>
                <textarea
                  value={settings.replyPromptTemplate}
                  onChange={(e) => setSettings((s) => ({ ...s, replyPromptTemplate: e.target.value }))}
                  rows={8}
                  className="w-full bg-white border border-slate-200 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-2">参考知识库（文本）</label>
                <textarea
                  value={settings.knowledgeBaseText}
                  onChange={(e) => setSettings((s) => ({ ...s, knowledgeBaseText: e.target.value }))}
                  rows={6}
                  placeholder="粘贴你的参考资料、报价口径、交付流程、FAQ 等…"
                  className="w-full bg-white border border-slate-200 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all font-mono"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">输出</h2>
            <p className="text-sm text-slate-500">生成后可一键复制，然后回到微信粘贴发送。</p>
          </div>

          <div className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                disabled={!result.trim()}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <Copy className="w-4 h-4" />
                {copied ? '已复制' : '复制回复'}
              </button>
              <button
                type="button"
                onClick={handleOpenWeChat}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <Link2 className="w-4 h-4" />
                跳转到微信
              </button>
              <span className="text-xs text-slate-500">若跳转无效：请用 Alt+Tab 切回微信。</span>
            </div>

            <textarea
              value={result}
              onChange={(e) => setResult(e.target.value)}
              rows={14}
              placeholder="这里会显示 AI 生成的回复…"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all font-mono"
            />

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-700 mb-2">即将发送给 AI 的提示词（预览）</div>
              <pre className="text-xs text-slate-600 whitespace-pre-wrap max-h-64 overflow-auto">
                {promptPreview}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

