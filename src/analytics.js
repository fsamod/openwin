import { GOATCOUNTER_URL } from './config.js';

const COPY_EVENT = {
  path: 'installer-copied',
  title: 'Installer copied',
  event: true
};

export function createTracker(url, windowImpl = globalThis.window) {
  const enabled = typeof url === 'string' && url.trim() !== '';

  return function trackInstallerCopy() {
    if (!enabled) {
      return false;
    }

    const goatcounter = windowImpl && windowImpl.goatcounter;
    if (!goatcounter || typeof goatcounter.count !== 'function') {
      return false;
    }

    goatcounter.count(COPY_EVENT);
    return true;
  };
}

export const trackInstallerCopy = createTracker(GOATCOUNTER_URL);
