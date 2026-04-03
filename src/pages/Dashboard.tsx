import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Users, MessageSquare, Zap, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { db } from '../firebase';
import { subscribeToRules } from '../services/rulesService';
import { subscribeToLogs } from '../services/logsService';
import type { LogEntry, MonitorRule } from '../types';

/** 无 eventType 时的兼容：关键词近似判断 */
function isLeadLogHeuristic(log: LogEntry) {
  const text = `${log.message} ${log.details ?? ''}`.toLowerCase();
  return text.includes('线索') || text.includes('需求') || text.includes('lead');
}

function isAutoReplyLogHeuristic(log: LogEntry) {
  const text = `${log.message} ${log.details ?? ''}`.toLowerCase();
  return text.includes('自动回复') || text.includes('reply');
}

/** 趋势图：结构化优先；reply_* 不参与线索/噪音对比 */
function chartBucket(log: LogEntry): 'lead' | 'ignored' | 'skip' {
  if (log.eventType === 'lead_detected') return 'lead';
  if (log.eventType === 'noise_ignored') return 'ignored';
  if (log.eventType === 'reply_sent' || log.eventType === 'reply_failed') return 'skip';
  if (log.eventType) return 'skip';
  return isLeadLogHeuristic(log) ? 'lead' : 'ignored';
}

function countLeads(logs: LogEntry[]) {
  return logs.filter(
    (log) => log.eventType === 'lead_detected' || (!log.eventType && isLeadLogHeuristic(log)),
  ).length;
}

function replySuccessAndFailure(logs: LogEntry[]) {
  let success = 0;
  let fail = 0;
  for (const log of logs) {
    if (log.eventType === 'reply_sent') {
      success += 1;
      continue;
    }
    if (log.eventType === 'reply_failed') {
      fail += 1;
      continue;
    }
    if (!log.eventType && isAutoReplyLogHeuristic(log)) {
      if (log.type === 'error') fail += 1;
      else success += 1;
    }
  }
  return { success, fail };
}

export function Dashboard() {
  const [rules, setRules] = useState<MonitorRule[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeToRules(setRules);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToLogs(setLogs);
    return () => unsubscribe();
  }, []);

  const chartData = useMemo(() => {
    const bucket = new Map<string, { leads: number; ignored: number }>();
    for (let hour = 0; hour < 24; hour += 1) {
      bucket.set(String(hour).padStart(2, '0'), { leads: 0, ignored: 0 });
    }

    logs.forEach((log) => {
      const hour = log.timestamp.slice(0, 2);
      const stats = bucket.get(hour);
      if (!stats) return;
      const bucketType = chartBucket(log);
      if (bucketType === 'skip') return;
      if (bucketType === 'lead') {
        stats.leads += 1;
      } else {
        stats.ignored += 1;
      }
    });

    const currentHour = new Date().getHours();
    const startHour = Math.max(0, currentHour - 6);
    const result: Array<{ time: string; leads: number; ignored: number }> = [];
    for (let hour = startHour; hour <= currentHour; hour += 1) {
      const key = String(hour).padStart(2, '0');
      const stats = bucket.get(key) ?? { leads: 0, ignored: 0 };
      result.push({ time: `${key}:00`, leads: stats.leads, ignored: stats.ignored });
    }
    return result;
  }, [logs]);

  const totalLeads = countLeads(logs);
  const { success: replySuccess, fail: replyFail } = replySuccessAndFailure(logs);
  const replyAttempts = replySuccess + replyFail;
  const replySuccessRate =
    replyAttempts > 0 ? (replySuccess / replyAttempts) * 100 : 100;
  const hasStructuredEvents = logs.some((log) => Boolean(log.eventType));

  const stats = [
    { title: '活跃规则', value: String(rules.filter((rule) => rule.status === 'active').length), icon: Activity, trend: `总计 ${rules.length} 条规则`, color: 'text-blue-600', bg: 'bg-blue-50' },
    { title: '监控群组', value: String(rules.length), icon: Users, trend: '实时同步', color: 'text-emerald-600', bg: 'bg-emerald-50' },
    {
      title: '拦截线索',
      value: String(totalLeads),
      icon: MessageSquare,
      trend: hasStructuredEvents ? '含 eventType: lead_detected' : '关键词回退（可写 eventType）',
      color: 'text-indigo-600',
      bg: 'bg-indigo-50',
    },
    {
      title: 'AI 自动回复',
      value: String(replySuccess),
      icon: Zap,
      trend: `${replySuccessRate.toFixed(1)}% 成功率（成功 ${replySuccess} / 尝试 ${replyAttempts}）`,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
    },
  ];

  return (
    <div className="space-y-6">
      {!db && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-medium text-amber-800">需要配置 Firebase</h4>
            <p className="text-sm text-amber-700 mt-1">
              当前尚未读取到 Firebase 配置，正在显示模拟数据。请确认 `.env` 中的 `VITE_FIREBASE_*` 配置并重启前端。
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">系统概览</h1>
          <p className="text-sm text-slate-500 mt-1">WLI 引擎实时性能指标</p>
        </div>
        <button className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors shadow-sm shadow-slate-900/10">
          导出报告
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.title} className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">{stat.title}</p>
                <h3 className="text-2xl font-semibold text-slate-900 mt-2">{stat.value}</h3>
              </div>
              <div className={`p-2.5 rounded-xl ${stat.bg}`}>
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
            </div>
            <div className="mt-4 flex items-center text-xs font-medium text-slate-500">
              <ArrowUpRight className="w-3.5 h-3.5 mr-1 text-emerald-500" />
              {stat.trend}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">线索拦截趋势</h3>
            <p className="text-sm text-slate-500">有效线索与忽略噪音的小时分布</p>
          </div>
          <select className="text-sm border-slate-200 rounded-lg bg-slate-50 px-3 py-1.5 focus:ring-slate-900 focus:border-slate-900">
            <option>今天</option>
            <option>昨天</option>
            <option>过去 7 天</option>
          </select>
        </div>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorLeads" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0f172a" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#0f172a" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorIgnored" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="#94a3b8" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '4 4' }}
              />
              <Area type="monotone" dataKey="leads" stroke="#0f172a" strokeWidth={2} fillOpacity={1} fill="url(#colorLeads)" name="线索" />
              <Area type="monotone" dataKey="ignored" stroke="#94a3b8" strokeWidth={2} fillOpacity={1} fill="url(#colorIgnored)" name="忽略" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
