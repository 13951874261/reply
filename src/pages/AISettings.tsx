import React, { useEffect, useState } from 'react';
import { Bot, Save, Sliders, MessageSquareText, Image as ImageIcon, FileText, RefreshCw } from 'lucide-react';
import { fetchLuminaModels, testAiPrompt } from '../services/aiService';
import { db } from '../firebase';
import { DEFAULT_AI_ENGINE, saveAiSettings, subscribeAiSettings } from '../services/aiSettingsService';
import type { AiEngineSettings } from '../types';

function pickDefaultModelId(list: { id: string }[], previous: string): string {
  if (previous && list.some((m) => m.id === previous)) {
    return previous;
  }
  const preferred = list.find((m) => m.id === 'gemini-2.5-flash');
  return preferred?.id ?? list[0]?.id ?? '';
}

export function AISettings() {
  const [models, setModels] = useState<{ id: string; owned_by?: string }[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState('');
  const [model, setModel] = useState(DEFAULT_AI_ENGINE.modelId);
  const [prompt, setPrompt] = useState(DEFAULT_AI_ENGINE.textPrompt);
  const [imagePrompt, setImagePrompt] = useState(DEFAULT_AI_ENGINE.imagePrompt);
  const [chatSummaryPrompt, setChatSummaryPrompt] = useState(DEFAULT_AI_ENGINE.chatSummaryPrompt);
  const [replyTemplate, setReplyTemplate] = useState(DEFAULT_AI_ENGINE.replyTemplate);
  const [temperature, setTemperature] = useState(DEFAULT_AI_ENGINE.temperature);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState('');
  const [testError, setTestError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveOk, setSaveOk] = useState(false);

  useEffect(() => {
    if (!db) {
      return;
    }
    const unsubscribe = subscribeAiSettings((data) => {
      if (!data) {
        return;
      }
      setModel(data.modelId);
      setTemperature(data.temperature);
      setPrompt(data.textPrompt);
      setImagePrompt(data.imagePrompt);
      setChatSummaryPrompt(data.chatSummaryPrompt);
      setReplyTemplate(data.replyTemplate);
    });
    return () => unsubscribe();
  }, []);

  const loadModels = async () => {
    setModelsLoading(true);
    setModelsError('');
    try {
      const list = await fetchLuminaModels();
      setModels(list);
      setModel((prev) => pickDefaultModelId(list, prev));
      if (list.length === 0) {
        setModelsError('网关返回的模型列表为空');
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : '加载模型列表失败';
      setModelsError(message);
      setModels([]);
    } finally {
      setModelsLoading(false);
    }
  };

  useEffect(() => {
    void loadModels();
  }, []);

  const buildSettingsPayload = (): AiEngineSettings => ({
    modelId: model,
    temperature,
    textPrompt: prompt,
    imagePrompt,
    chatSummaryPrompt,
    replyTemplate,
  });

  const handleSave = async () => {
    if (!db) {
      setSaveError('Firebase 未配置，无法保存');
      return;
    }
    setSaving(true);
    setSaveError('');
    setSaveOk(false);
    try {
      await saveAiSettings(buildSettingsPayload());
      setSaveOk(true);
      window.setTimeout(() => setSaveOk(false), 2500);
    } catch (e) {
      const message = e instanceof Error ? e.message : '保存失败';
      setSaveError(message);
    } finally {
      setSaving(false);
    }
  };

  const handleTestPrompt = async () => {
    if (!model.trim()) {
      setTestError('请先加载并选择主力模型');
      return;
    }
    try {
      setTesting(true);
      setTestError('');
      const response = await testAiPrompt(prompt, { model, temperature });
      setTestResult(response);
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : 'AI 引擎调用失败';
      setTestError(message);
      setTestResult('');
    } finally {
      setTesting(false);
    }
  };

  const modelInList = model && models.some((m) => m.id === model);

  return (
    <div className="space-y-6 max-w-4xl">
      {!db && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
          Firebase 未配置，无法将 AI 设置保存到云端。请配置 `.env` 中的 `VITE_FIREBASE_*` 后重启。
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">AI 引擎设置</h1>
          <p className="text-sm text-slate-500 mt-1">配置多模态分析与动态话术生成（Firestore：`settings/ai`）</p>
        </div>
        <div className="flex items-center gap-3">
          {saveOk && <span className="text-sm text-emerald-600">已保存</span>}
          {saveError && <span className="text-sm text-rose-600 max-w-xs truncate">{saveError}</span>}
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || !db}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors shadow-sm shadow-slate-900/10 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? '保存中…' : '保存更改'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Bot className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">模型配置</h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label className="block text-sm font-medium text-slate-700">主力模型</label>
                <button
                  type="button"
                  onClick={() => void loadModels()}
                  disabled={modelsLoading}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${modelsLoading ? 'animate-spin' : ''}`} />
                  刷新列表
                </button>
              </div>
              <select 
                value={modelsLoading ? '' : model}
                onChange={(e) => setModel(e.target.value)}
                disabled={modelsLoading || (!modelsLoading && models.length === 0 && !model)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all disabled:opacity-60"
              >
                {modelsLoading ? (
                  <option value="">正在拉取模型列表…（约 35s 内超时）</option>
                ) : models.length === 0 && !model ? (
                  <option value="">无可选模型</option>
                ) : (
                  <>
                    {model && !modelInList && (
                      <option value={model}>{model}（已保存，当前列表未包含）</option>
                    )}
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.id}{m.owned_by ? ` · ${m.owned_by}` : ''}
                      </option>
                    ))}
                  </>
                )}
              </select>
              {modelsError && (
                <p className="text-xs text-rose-600 mt-2">{modelsError}</p>
              )}
              {!modelsError && (
                <p className="text-xs text-slate-500 mt-2">
                  默认浏览器直连 Lumina（需在 .env 配置 VITE_LUMINA_API_KEY）。仅当设置 VITE_AI_USE_LOCAL_PROXY=1 时才走本机 api_server。选中的模型 id 作为 chat 请求的 model 字段。
                </p>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">温度 (Temperature)</label>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={temperature}
                  onChange={(event) => setTemperature(Number(event.target.value))}
                  className="w-full accent-slate-900"
                />
                <span className="text-sm font-medium text-slate-700 w-8">{temperature.toFixed(1)}</span>
              </div>
              <p className="text-xs text-slate-500 mt-2">较低的值会生成更具确定性的回复。</p>
            </div>
          </div>
        </div>

        <div className="p-6 border-b border-slate-100 bg-slate-50/30">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <Sliders className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">意图识别提示词</h2>
          </div>
          
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <MessageSquareText className="w-4 h-4 text-slate-400" /> 文本分析
              </div>
              <textarea 
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={3}
                className="w-full bg-white border border-slate-200 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all font-mono"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestPrompt}
                  disabled={testing || !model.trim()}
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {testing ? '测试中...' : '测试提示词'}
                </button>
                <span className="text-xs text-slate-500">默认直连 Lumina `POST /v1/chat/completions`（stream 开启）；仅 `VITE_AI_USE_LOCAL_PROXY=1` 时走本机 `/api/ai/analyze`</span>
              </div>
              {testError && (
                <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
                  {testError}
                </div>
              )}
              {testResult && (
                <pre className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-3 py-2 whitespace-pre-wrap">
                  {testResult}
                </pre>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <ImageIcon className="w-4 h-4 text-slate-400" /> 图片/UI 分析
              </div>
              <textarea 
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                rows={3}
                className="w-full bg-white border border-slate-200 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all font-mono"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <FileText className="w-4 h-4 text-slate-400" /> 聊天记录总结
              </div>
              <textarea 
                value={chatSummaryPrompt}
                onChange={(e) => setChatSummaryPrompt(e.target.value)}
                rows={3}
                className="w-full bg-white border border-slate-200 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all font-mono"
              />
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
              <MessageSquareText className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">动态回复话术模板</h2>
          </div>
          
          <textarea 
            value={replyTemplate}
            onChange={(e) => setReplyTemplate(e.target.value)}
            rows={4}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded border border-slate-200 font-mono">{'{sender}'}</span>
            <span className="px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded border border-slate-200 font-mono">{'{domain}'}</span>
            <span className="px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded border border-slate-200 font-mono">{'{ai_summary}'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
