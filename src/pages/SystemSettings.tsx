import React, { useEffect, useState } from 'react';
import { ShieldAlert, Clock, Smartphone, Globe, Save } from 'lucide-react';
import { db } from '../firebase';
import {
  DEFAULT_SYSTEM_AUTOMATION,
  saveSystemSettings,
  subscribeSystemSettings,
} from '../services/systemSettingsService';

export function SystemSettings() {
  const [minDelay, setMinDelay] = useState(DEFAULT_SYSTEM_AUTOMATION.minReplyDelaySec);
  const [maxDelay, setMaxDelay] = useState(DEFAULT_SYSTEM_AUTOMATION.maxReplyDelaySec);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [sendAlertOnError, setSendAlertOnError] = useState(true);
  const [sendLeadToWebhook, setSendLeadToWebhook] = useState(true);
  const [lockResolution, setLockResolution] = useState(false);
  const [rdpGuard, setRdpGuard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveOk, setSaveOk] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!db) {
      return;
    }
    const unsub = subscribeSystemSettings((data) => {
      if (!data) {
        return;
      }
      setMinDelay(data.minReplyDelaySec);
      setMaxDelay(data.maxReplyDelaySec);
      setWebhookUrl(data.webhookUrl);
      setSendAlertOnError(data.sendAlertOnError);
      setSendLeadToWebhook(data.sendLeadToWebhook);
      setLockResolution(data.lockResolution800x600);
      setRdpGuard(data.rdpDisconnectGuard);
    });
    return () => unsub();
  }, []);

  const handleSave = async () => {
    if (!db) {
      setSaveError('Firebase 未配置');
      return;
    }
    setSaving(true);
    setSaveError('');
    setSaveOk(false);
    try {
      await saveSystemSettings({
        minReplyDelaySec: minDelay,
        maxReplyDelaySec: maxDelay,
        webhookUrl: webhookUrl.trim(),
        sendAlertOnError,
        sendLeadToWebhook,
        lockResolution800x600: lockResolution,
        rdpDisconnectGuard: rdpGuard,
      });
      setSaveOk(true);
      window.setTimeout(() => setSaveOk(false), 2500);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {!db && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
          Firebase 未配置，无法同步系统设置。请配置 `.env` 中的 `VITE_FIREBASE_*` 后重启。
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">系统与自动化</h1>
          <p className="text-sm text-slate-500 mt-1">
            配置延迟与 Webhook（Firestore：<code className="text-xs bg-slate-100 px-1 rounded">settings/system</code>
            ）；Python 引擎 <code className="text-xs bg-slate-100 px-1 rounded">get_system_automation()</code> 实时读取。
          </p>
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
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">拟人化交互延迟</h2>
              <p className="text-sm text-slate-500">模拟真实打字速度以规避防机器人检测</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">最小延迟 (秒)</label>
              <input
                type="number"
                value={minDelay}
                onChange={(e) => setMinDelay(Number(e.target.value))}
                step="0.5"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">最大延迟 (秒)</label>
              <input
                type="number"
                value={maxDelay}
                onChange={(e) => setMaxDelay(Number(e.target.value))}
                step="0.5"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all"
              />
            </div>
          </div>
          <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-100 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-sm text-slate-600">
              <strong>防封控警告：</strong> 将延迟设置在 2.0 秒以下会显著增加微信封号风险。推荐范围为 3.0秒 -
              8.0秒。
            </p>
          </div>
        </div>

        <div className="p-6 border-b border-slate-100 bg-slate-50/30">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Webhook 集成</h2>
              <p className="text-sm text-slate-500">将拦截到的线索路由至内部系统</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">企业微信 / 钉钉 Webhook URL</label>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..."
                className="w-full bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all font-mono"
              />
            </div>
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="sendAlerts"
                checked={sendAlertOnError}
                onChange={(e) => setSendAlertOnError(e.target.checked)}
                className="w-4 h-4 text-slate-900 rounded border-slate-300 focus:ring-slate-900"
              />
              <label htmlFor="sendAlerts" className="text-sm text-slate-700">
                将系统崩溃/异常警报发送至 Webhook
              </label>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="sendLeads"
                checked={sendLeadToWebhook}
                onChange={(e) => setSendLeadToWebhook(e.target.checked)}
                className="w-4 h-4 text-slate-900 rounded border-slate-300 focus:ring-slate-900"
              />
              <label htmlFor="sendLeads" className="text-sm text-slate-700">
                将结构化线索数据转发至 Webhook
              </label>
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-rose-50 text-rose-600">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">宿主机环境保护</h2>
              <p className="text-sm text-slate-500">配置项已持久化；具体 tscon/UIA 实现需在 PC 微信侧单独开发</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border border-slate-200 rounded-xl bg-white">
              <div>
                <h4 className="text-sm font-medium text-slate-900">锁定分辨率 (800x600)</h4>
                <p className="text-xs text-slate-500 mt-1">防止 UIAutomation 坐标漂移</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={lockResolution}
                onClick={() => setLockResolution(!lockResolution)}
                className={`relative inline-block w-12 h-6 rounded-full transition-colors cursor-pointer ${
                  lockResolution ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-1 bg-white w-4 h-4 rounded-full transition-transform ${
                    lockResolution ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between p-4 border border-slate-200 rounded-xl bg-white">
              <div>
                <h4 className="text-sm font-medium text-slate-900">RDP 断开保护</h4>
                <p className="text-xs text-slate-500 mt-1">通过 tscon 保持 GUI 渲染活跃</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={rdpGuard}
                onClick={() => setRdpGuard(!rdpGuard)}
                className={`relative inline-block w-12 h-6 rounded-full transition-colors cursor-pointer ${
                  rdpGuard ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-1 bg-white w-4 h-4 rounded-full transition-transform ${
                    rdpGuard ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
