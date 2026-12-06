import { registerSW } from 'virtual:pwa-register';
import i18n from '@/i18n';
import { useToastStore } from '@/stores/toastStore';

const HOUR = 60 * 60 * 1000;

/**
 * Registers the service worker (production only: the plugin's dev worker is off)
 * and turns "a new build is waiting" into a toast. The user picks the moment to
 * reload, so a half-typed entry is never thrown away by a silent swap.
 */
export function initPwa(): void {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;

  const updateSW = registerSW({
    onNeedRefresh() {
      useToastStore.getState().addToast('info', i18n.t('pwa.updateAvailable', { ns: 'common' }), {
        label: i18n.t('pwa.reload', { ns: 'common' }),
        onClick: () => void updateSW(true),
      });
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // A standalone PWA is rarely cold-started, so check for a new build when
      // the app returns to the foreground and once an hour while it stays open.
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => undefined);
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
      setInterval(check, HOUR);
    },
  });
}
