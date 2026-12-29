import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import './index.css';
import { App } from './App';

// Promote non-blocking Google Fonts stylesheet safely after first paint
try {
  const gf = document.getElementById('gf-css') as HTMLLinkElement | null;
  if (gf) gf.media = 'all';
} catch {
  // Ignore font activation errors in restricted sandboxes
}

// Auto-refresh once when a newly deployed service worker takes control
try {
  if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      window.location.reload();
    });
  }
} catch {
  // Ignore in opaque/sandboxed iframes
}

if (Capacitor.isNativePlatform()) {
  void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  void StatusBar.setBackgroundColor({ color: '#0a151c' }).catch(() => {});
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
