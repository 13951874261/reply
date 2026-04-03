import React from 'react';
import { LayoutDashboard, Settings, Activity, ShieldAlert, Bot, WandSparkles } from 'lucide-react';
import { cn } from '../lib/utils';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
}

export function Sidebar({ isOpen, setIsOpen }: SidebarProps) {
  const navItems = [
    { name: '系统概览', icon: LayoutDashboard, path: '/' },
    { name: '监控规则', icon: Activity, path: '/rules' },
    { name: '实时日志', icon: ShieldAlert, path: '/logs' },
    { name: '手动生成回复', icon: WandSparkles, path: '/quick-reply' },
    { name: 'AI 引擎设置', icon: Bot, path: '/ai' },
    { name: '系统设置', icon: Settings, path: '/settings' },
  ];

  const isFileProtocol = window.location.protocol === 'file:';
  const currentPath = isFileProtocol
    ? ((window.location.hash || '#/').replace(/^#/, '') || '/')
    : window.location.pathname;

  return (
    <aside
      className={cn(
        "bg-white border-r border-slate-200 transition-all duration-300 ease-in-out flex flex-col h-full",
        isOpen ? "w-64" : "w-20"
      )}
    >
      <div className="h-16 flex items-center justify-between px-4 border-b border-slate-100">
        {isOpen && (
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <span className="font-semibold text-slate-900 truncate">WLI 系统</span>
          </div>
        )}
        {!isOpen && (
          <div className="w-full flex justify-center">
            <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-white" />
            </div>
          </div>
        )}
      </div>

      <nav className="flex-1 py-6 px-3 space-y-1">
        {navItems.map((item) => {
          const isActive = currentPath === item.path || (currentPath === '' && item.path === '/');
          return (
            <a
              key={item.name}
              href={isFileProtocol ? `#${item.path}` : item.path}
              onClick={(e) => {
                e.preventDefault();
                if (isFileProtocol) {
                  window.location.hash = item.path;
                  window.dispatchEvent(new Event('hashchange'));
                } else {
                  window.history.pushState({}, '', item.path);
                  window.dispatchEvent(new Event('popstate'));
                }
              }}
              className={cn(
                "flex items-center px-3 py-2.5 rounded-xl transition-all duration-200 group relative",
                isActive 
                  ? "bg-slate-900 text-white shadow-md shadow-slate-900/10" 
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <item.icon className={cn("w-5 h-5 shrink-0", isOpen ? "mr-3" : "mx-auto")} />
              {isOpen && <span className="font-medium text-sm">{item.name}</span>}
              
              {/* Tooltip for collapsed state */}
              {!isOpen && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-xs rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible whitespace-nowrap z-50 transition-all">
                  {item.name}
                </div>
              )}
            </a>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-100">
        <div className={cn("flex items-center", isOpen ? "justify-between" : "justify-center")}>
          {isOpen && (
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <div className="flex flex-col truncate">
                <span className="text-xs font-medium text-slate-900">系统运行中</span>
                <span className="text-[10px] text-slate-500">延迟: 42ms</span>
              </div>
            </div>
          )}
          {!isOpen && (
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          )}
        </div>
      </div>
    </aside>
  );
}
