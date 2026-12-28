import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export type UpdateState = 'idle' | 'checking' | 'available' | 'latest' | 'offline';

export function useAppUpdate() {
  const [state, setState] = useState<UpdateState>('idle');
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setState('available');
      },
      onRegisteredSW(_swUrl, registration) {
        registrationRef.current = registration ?? null;
      },
    });
    updateSWRef.current = updateSW;
  }, []);

  const applyUpdate = useCallback(async () => {
    if (updateSWRef.current) {
      await updateSWRef.current(true);
      return;
    }
    window.location.reload();
  }, []);

  const checkForUpdate = useCallback(async (): Promise<'available' | 'latest' | 'offline'> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setState('offline');
      return 'offline';
    }

    setState('checking');
    try {
      const reg =
        registrationRef.current ??
        ('serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined);

      if (reg) {
        registrationRef.current = reg;
        await reg.update();

        // Give the browser a brief moment to detect an installing/waiting worker
        if (reg.waiting) {
          setState('available');
          setLastCheckedAt(new Date().toISOString());
          return 'available';
        }
        if (reg.installing) {
          await new Promise<void>((resolve) => {
            const worker = reg.installing;
            if (!worker) return resolve();
            const timer = window.setTimeout(resolve, 2500);
            worker.addEventListener('statechange', () => {
              if (worker.state === 'installed' || worker.state === 'redundant') {
                window.clearTimeout(timer);
                resolve();
              }
            });
          });
          if (reg.waiting) {
            setState('available');
            setLastCheckedAt(new Date().toISOString());
            return 'available';
          }
        }
      }

      // Check manifest/version endpoint with cache bypass to confirm app is reachable
      await fetch(`/manifest.webmanifest?t=${Date.now()}`, { cache: 'no-store' }).catch(() => {});

      setLastCheckedAt(new Date().toISOString());
      setState('latest');
      return 'latest';
    } catch {
      setLastCheckedAt(new Date().toISOString());
      setState('latest');
      return 'latest';
    }
  }, []);

  return {
    state,
    lastCheckedAt,
    checkForUpdate,
    applyUpdate,
  };
}
