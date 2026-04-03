import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, MoreVertical, Shield, ShieldOff, Edit2, Trash2 } from 'lucide-react';
import { db } from '../firebase';
import { addRule, removeRule, subscribeToRules, updateRuleStatus } from '../services/rulesService';
import type { MonitorRule } from '../types';

export function MonitorRules() {
  const [searchTerm, setSearchTerm] = useState('');
  const [rules, setRules] = useState<MonitorRule[]>([]);
  const [error, setError] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newSenders, setNewSenders] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToRules(setRules);
    return () => unsubscribe();
  }, []);

  const filteredRules = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    if (!keyword) {
      return rules;
    }

    return rules.filter((rule) => {
      const groupMatched = rule.groupName.toLowerCase().includes(keyword);
      const senderMatched = rule.senders.some((sender) => sender.toLowerCase().includes(keyword));
      return groupMatched || senderMatched;
    });
  }, [rules, searchTerm]);

  const activeCount = rules.filter((rule) => rule.status === 'active').length;
  const pausedCount = rules.filter((rule) => rule.status === 'paused').length;

  const handleAddRule = async () => {
    const groupName = newGroupName.trim();
    if (!groupName) {
      setError('请输入微信群名');
      return;
    }

    const senders = newSenders
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);

    try {
      setIsSubmitting(true);
      setError('');
      await addRule({
        groupName,
        senders,
        status: 'active',
        matches: 0,
      });
      setNewGroupName('');
      setNewSenders('');
      setIsCreateOpen(false);
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : '新建规则失败';
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (rule: MonitorRule) => {
    const nextStatus = rule.status === 'active' ? 'paused' : 'active';
    try {
      setError('');
      await updateRuleStatus(rule.id, nextStatus);
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : '更新规则状态失败';
      setError(message);
    }
  };

  const handleDeleteRule = async (id: string) => {
    const confirmed = window.confirm('确认删除这条规则吗？');
    if (!confirmed) {
      return;
    }

    try {
      setError('');
      await removeRule(id);
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : '删除规则失败';
      setError(message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">监控规则</h1>
          <p className="text-sm text-slate-500 mt-1">配置目标范围和白名单逻辑</p>
        </div>
        <button
          onClick={() => setIsCreateOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors shadow-sm shadow-slate-900/10"
        >
          <Plus className="w-4 h-4" />
          新建规则
        </button>
      </div>
      {isCreateOpen && (
        <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">新建监控规则</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="微信群名，例如：外包项目需求对接群"
              value={newGroupName}
              onChange={(event) => setNewGroupName(event.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all"
            />
            <input
              type="text"
              placeholder="白名单发信人，多个用逗号分隔"
              value={newSenders}
              onChange={(event) => setNewSenders(event.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleAddRule}
              disabled={isSubmitting}
              className="px-3 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {isSubmitting ? '保存中...' : '保存规则'}
            </button>
            <button
              onClick={() => {
                setIsCreateOpen(false);
                setNewGroupName('');
                setNewSenders('');
              }}
              className="px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              取消
            </button>
          </div>
        </div>
      )}
      {!db && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
          Firebase 未配置，规则实时同步不可用。请先配置 `.env` 中的 `VITE_FIREBASE_*` 变量。
        </div>
      )}
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-700">{error}</div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="relative w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="搜索群组或发信人..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900 transition-all"
            />
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-500" /> 运行中 ({activeCount})</span>
            <span className="flex items-center gap-1.5 ml-4"><div className="w-2 h-2 rounded-full bg-slate-300" /> 已暂停 ({pausedCount})</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 text-xs uppercase tracking-wider text-slate-500 font-medium border-b border-slate-100">
                <th className="px-6 py-4">微信群名</th>
                <th className="px-6 py-4">白名单发信人</th>
                <th className="px-6 py-4">状态</th>
                <th className="px-6 py-4">匹配次数</th>
                <th className="px-6 py-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRules.map((rule) => (
                <tr key={rule.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900">{rule.groupName}</div>
                    <div className="text-xs text-slate-500 mt-0.5">ID: {rule.id}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1.5">
                      {rule.senders.map(sender => (
                        <span key={sender} className="inline-flex items-center px-2 py-1 rounded-md bg-slate-100 text-slate-600 text-xs font-medium border border-slate-200/60">
                          {sender}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {rule.status === 'active' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-medium border border-emerald-200/60">
                        <Shield className="w-3.5 h-3.5" /> 运行中
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-medium border border-slate-200/60">
                        <ShieldOff className="w-3.5 h-3.5" /> 已暂停
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm font-medium text-slate-900">{rule.matches}</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleToggleStatus(rule)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteRule(rule.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRules.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-sm text-slate-500">
                    暂无规则数据
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
