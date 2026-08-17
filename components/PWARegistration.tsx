"use client";

import { useEffect } from 'react';
import { startSessionMirror } from '@/utils/sessionMirror';

export default function PWARegistration() {
  useEffect(() => {
    // Start auth session mirroring
    const stopMirror = startSessionMirror();

    if (!('serviceWorker' in navigator)) {
      return () => stopMirror();
    }

    const registerSW = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js');
      } catch (err) {
        console.error('Service Worker registration failed:', err);
      }
    };

    // Defer registration to avoid blocking critical initial load
    if (document.readyState === 'complete') {
      registerSW();
    } else {
      window.addEventListener('load', registerSW);
    }

    // Single clean teardown
    return () => {
      window.removeEventListener('load', registerSW);
      stopMirror();
    };
  }, []);

  return null;
}