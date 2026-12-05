const STORAGE_KEY = 'openwin-theme-v1';
const root = document.documentElement;
const colorSchemeQuery = window.matchMedia('(prefers-color-scheme: light)');
const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

let activeTransition = null;
let themeIntent = null;
let revealGeneration = 0;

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
    meta.setAttribute('content', next === 'light' ? '#f8fafd' : '#111318');
  }

  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch (error) {
    }
  }

  window.dispatchEvent(new CustomEvent('openwin:themechange', { detail: { theme: next } }));
  return next;
}

function getRevealOrigin(event) {
  const target =
    event && event.currentTarget instanceof Element
      ? event.currentTarget
      : document.querySelector('#themeToggle');
  const rect = target ? target.getBoundingClientRect() : null;

  if (!rect || (rect.width === 0 && rect.height === 0)) {
    return { x: window.innerWidth - 40, y: window.innerHeight * 0.08 };
  }

  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function prepareInkReveal(origin) {
  const radius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y)
  );

  root.style.setProperty('--md-ink-x', `${origin.x}px`);
  root.style.setProperty('--md-ink-y', `${origin.y}px`);
  root.style.setProperty('--md-ink-r', `${Math.ceil(radius) + 12}px`);
}

function clearInkReveal() {
  root.style.removeProperty('--md-ink-x');
  root.style.removeProperty('--md-ink-y');
  root.style.removeProperty('--md-ink-r');
  delete root.dataset.themeAnimating;
}

export function toggleTheme(event) {
  const next = (themeIntent ?? getTheme()) === 'light' ? 'dark' : 'light';
  themeIntent = next;
  const generation = ++revealGeneration;

  if (activeTransition) {
    try {
      activeTransition.skipTransition();
    } catch {}
    activeTransition = null;
    themeIntent = null;
    clearInkReveal();
    return applyTheme(next, { persist: true });
  }

  if (reduceMotionQuery.matches || typeof document.startViewTransition !== 'function') {
    themeIntent = null;
    return applyTheme(next, { persist: true });
  }

  try {
    prepareInkReveal(getRevealOrigin(event));

    root.dataset.themeAnimating = '';

    const transition = document.startViewTransition(() => {
      if (generation !== revealGeneration) {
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
          clearInkReveal();
        }
      });

    return next;
  } catch {
    themeIntent = null;
    clearInkReveal();
    return applyTheme(next, { persist: true });
  }
}

function initTheme() {
  const stored = readStoredTheme();
  applyTheme(stored ?? (colorSchemeQuery.matches ? 'light' : 'dark'));
}

colorSchemeQuery.addEventListener('change', (event) => {
  if (readStoredTheme() === null) {
    applyTheme(event.matches ? 'light' : 'dark');
  }
});

initTheme();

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
