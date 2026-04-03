import React, { useState, useEffect } from 'react';
import { Terminal, Filter, Download, Play, Pause, AlertCircle, CheckCircle2, MessageSquare } from 'lucide-react';
import { cn } from '../lib/utils';
import { db } from '../firebase';
import { subscribeToLogs } from '../services/logsService';
import type { LogEntry, LogType } from '../types';

const initialLogs: LogEntry[] = [
  { id: '1', timestamp: '14:23:45.120', type: 'info', message: '系统初始化完成。WLI 引擎 v2.1.0 已启动。' },
  { id: '2', timestamp: '14:23:46.055', type: 'success', message: '已连接至 PC 微信客户端 (wxauto)。' },
  { id: '3', timestamp: '14:24:12.890', type: 'info', message: '正在监控 2 个活跃群组。' },
  { id: '4', timestamp: '14:25:01.222', type: 'info', message: '拦截到新消息。', group: '外包项目需求对接群', sender: '中介-王经理', details: '有个医疗小程序需求，预算5w，谁接？' },
  { id: '5', timestamp: '14:25:02.105', type: 'success', message: 'AI 解析完成：有效线索。', details: '意图: 小程序开发。领域: 医疗。' },
  { id: '6', timestamp: '14:25:05.440', type: 'info', message: '模拟打字延迟 (3.3秒)...' },
  { id: '7', timestamp: '14:25:08.780', type: 'success', message: '自动回复已发送。', details: '@中介-王经理 收到需求。我们技术团队在医疗小程序领域具备成熟的研发交付能力。请问该项目是否具备详尽的PRD文档或UI原型？' },
];

export function LiveLogs() {
  const [logs, setLogs] = useState<LogEntry[]>(initialLogs);
  const [isPaused, setIsPaused] = useState(false);
  const [filter, setFilter] = useState<LogType | 'all'>('all');

  useEffect(() => {
    if (isPaused || !db) {
      return;
    }

    const unsubscribe = subscribeToLogs((nextLogs) => {
      setLogs(nextLogs);
    });

    return () => unsubscribe();
  }, [isPaused]);

  // Local heartbeat simulation only when Firebase is unavailable
  useEffect(() => {
    if (isPaused || db) return;
    
    const interval = setInterval(() => {
      if (Math.random() > 0.7) {
        const newLog: LogEntry = {
          id: Date.now().toString(),
          timestamp: new Date().toISOString().substring(11, 23),
          type: 'info',
          message: 'Heartbeat ping: OK',
        };
        setLogs(prev => [newLog, ...prev].slice(0, 100));
      }
    }, 3000);
    
    return () => clearInterval(interval);
  }, [isPaused]);

  const filteredLogs = logs.filter(log => filter === 'all' || log.type === filter);

  const getIcon = (type: LogType) => {
    switch (type) {
      case 'info': return <Terminal className="w-4 h-4 text-blue-500" />;
      case 'success': return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'warning': return <AlertCircle className="w-4 h-4 text-amber-500" />;
      case 'error': return <AlertCircle className="w-4 h-4 text-red-500" />;
    }
  };

  return (
    <div className="space-y-6 h-[calc(100vh-8rem)] flex flex-col">
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">实时日志流</h1>
          <p className="text-sm text-slate-500 mt-1">实时处理日志与 AI 决策过程</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200/60">
            {(['all', 'info', 'success', 'warning', 'error'] as const).map(t => {
              const labels: Record<string, string> = { all: '全部', info: '信息', success: '成功', warning: '警告', error: '错误' };
              return (
                <button
                  key={t}
                  onClick={() => setFilter(t)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-all",
                    filter === t ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  {labels[t]}
                </button>
              );
            })}
          </div>
          <div className="w-px h-6 bg-slate-200 mx-1" />
          <button 
            onClick={() => setIsPaused(!isPaused)}
            className={cn(
              "flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border transition-colors shadow-sm",
              isPaused 
                ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100" 
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            )}
          >
            {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            {isPaused ? '恢复' : '暂停'}
          </button>
          <button className="p-2 bg-white text-slate-500 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm">
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>
      {!db && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800 shrink-0">
          Firebase 未配置，当前显示本地模拟日志。
        </div>
      )}

      <div className="flex-1 bg-[#1E1E1E] rounded-2xl border border-slate-800 shadow-xl overflow-hidden flex flex-col font-mono text-sm relative">
        <div className="h-10 bg-[#2D2D2D] border-b border-[#3D3D3D] flex items-center px-4 shrink-0">
          <div className="flex gap-2">
            <div className="w-3 h-3 rounded-full bg-[#FF5F56]" />
            <div className="w-3 h-3 rounded-full bg-[#FFBD2E]" />
            <div className="w-3 h-3 rounded-full bg-[#27C93F]" />
          </div>
          <div className="mx-auto text-[#858585] text-xs flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5" />
            wli-engine-tty1
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filteredLogs.map((log) => (
            <div key={log.id} className="group flex items-start gap-3 hover:bg-white/5 p-1.5 -mx-1.5 rounded transition-colors">
              <div className="text-[#858585] shrink-0 w-24 select-none">[{log.timestamp}]</div>
              <div className="shrink-0 mt-0.5">{getIcon(log.type)}</div>
              <div className="flex-1 min-w-0">
                <div className={cn(
                  "font-medium",
                  log.type === 'info' && "text-[#D4D4D4]",
                  log.type === 'success' && "text-[#4EC9B0]",
                  log.type === 'warning' && "text-[#CE9178]",
                  log.type === 'error' && "text-[#F44747]"
                )}>
                  {log.message}
                </div>
                {(log.group || log.sender) && (
                  <div className="mt-1 flex items-center gap-2 text-xs text-[#9CDCFE]">
                    <MessageSquare className="w-3 h-3" />
                    <span>[{log.group}]</span>
                    <span className="text-[#DCDCAA]">{log.sender}</span>
                  </div>
                )}
                {log.details && (
                  <div className="mt-1 text-[#CE9178] text-xs pl-2 border-l-2 border-[#404040] whitespace-pre-wrap">
                    {log.details}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        
        {/* Scroll to bottom gradient */}
        <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[#1E1E1E] to-transparent pointer-events-none" />
      </div>
    </div>
  );
}
