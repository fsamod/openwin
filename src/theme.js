const STORAGE_KEY = 'openwin-theme-v1';
const root = document.documentElement;
const systemScheme = window.matchMedia('(prefers-color-scheme: dark)');
const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

let preference = readStoredTheme();
let activeTransition = null;
let themeIntent = null;
let themeGeneration = 0;

function readStoredTheme() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch (error) {
    return null;
  }
}

export function getTheme() {
  return root.dataset.theme === 'light' ? 'light' : 'dark';
}

export function applyTheme(theme, { persist = false } = {}) {
  const next = theme === 'light' ? 'light' : 'dark';
  root.dataset.theme = next;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', next === 'light' ? '#f8f9fa' : '#101112');
  }

  if (persist) {
    // Switching back to the system color resumes automatic updates.
    preference = next === systemTheme() ? null : next;
    try {
      if (preference) {
        window.localStorage.setItem(STORAGE_KEY, preference);
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch (error) {
    }
  }

  window.dispatchEvent(new CustomEvent('openwin:themechange', { detail: { theme: next } }));
  return next;
}

export function toggleTheme() {
  const next = (themeIntent ?? getTheme()) === 'light' ? 'dark' : 'light';
  themeIntent = next;
  const generation = ++themeGeneration;

  if (activeTransition) {
    try {
      activeTransition.skipTransition();
    } catch {}
    activeTransition = null;
    themeIntent = null;
    return applyTheme(next, { persist: true });
  }

  if (reduceMotionQuery.matches || typeof document.startViewTransition !== 'function') {
    themeIntent = null;
    return applyTheme(next, { persist: true });
  }

  try {
    const transition = document.startViewTransition(() => {
      if (generation !== themeGeneration) {
        return;
      }
      themeIntent = null;
      applyTheme(next, { persist: true });
    });
    activeTransition = transition;

    transition.ready.catch(() => {});
    transition.updateCallbackDone.catch(() => {});

    transition.finished
      .catch(() => {})
      .finally(() => {
        if (activeTransition === transition) {
          activeTransition = null;
          themeIntent = null;
        }
      });

    return next;
  } catch {
    themeIntent = null;
    return applyTheme(next, { persist: true });
  }
}

function systemTheme() {
  return systemScheme.matches ? 'dark' : 'light';
}

applyTheme(preference ?? systemTheme());
systemScheme.addEventListener('change', () => {
  if (!preference && !themeIntent) {
    applyTheme(systemTheme());
  }
});

const toggleButton = document.querySelector('#themeToggle');

function syncToggleButton() {
  if (!toggleButton) {
    return;
  }

  const label = getTheme() === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
  toggleButton.setAttribute('aria-label', label);
  toggleButton.setAttribute('title', label);
}

if (toggleButton) {
  toggleButton.addEventListener('click', toggleTheme);
  window.addEventListener('openwin:themechange', syncToggleButton);
  syncToggleButton();
}
