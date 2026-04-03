/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { MonitorRules } from './pages/MonitorRules';
import { LiveLogs } from './pages/LiveLogs';
import { AISettings } from './pages/AISettings';
import { SystemSettings } from './pages/SystemSettings';
import { QuickReply } from './pages/QuickReply';
import { auth } from './firebase';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';

function getCurrentPath(): string {
  // Electron 打包后是 file:// 协议，使用 hash 路由更稳定
  if (window.location.protocol === 'file:') {
    const h = window.location.hash || '#/';
    const raw = h.startsWith('#') ? h.slice(1) : h;
    return raw || '/';
  }
  return window.location.pathname || '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState(getCurrentPath());

  useEffect(() => {
    const onLocationChange = () => {
      setCurrentPath(getCurrentPath());
    };

    window.addEventListener('popstate', onLocationChange);
    window.addEventListener('hashchange', onLocationChange);
    return () => {
      window.removeEventListener('popstate', onLocationChange);
      window.removeEventListener('hashchange', onLocationChange);
    };
  }, []);

  useEffect(() => {
    if (!auth) {
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        return;
      }

      try {
        await signInAnonymously(auth);
      } catch (error) {
        console.error('Anonymous sign-in failed:', error);
      }
    });

    return () => unsubscribe();
  }, []);

  const renderPage = () => {
    switch (currentPath) {
      case '/':
        return <Dashboard />;
      case '/rules':
        return <MonitorRules />;
      case '/logs':
        return <LiveLogs />;
      case '/ai':
        return <AISettings />;
      case '/settings':
        return <SystemSettings />;
      case '/quick-reply':
        return <QuickReply />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <Layout>
      {renderPage()}
    </Layout>
  );
}

