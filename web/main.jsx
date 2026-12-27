import React from 'react';
import { createRoot } from 'react-dom/client';
import { Theme } from '@astryxdesign/core/theme';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import { stoneTheme } from '@astryxdesign/theme-stone/built';
import zhCN from '@astryxdesign/core/locales/zh-CN.generated.js';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-stone/theme.css';
import './styles.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <Theme theme={stoneTheme} mode="light">
    <InternationalizationProvider locale="zh-CN" messages={{ 'zh-CN': zhCN }}>
      <App />
    </InternationalizationProvider>
  </Theme>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
