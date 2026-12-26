import en from './locales/en.json' with { type: 'json' };
import de from './locales/de.json' with { type: 'json' };
import es from './locales/es.json' with { type: 'json' };
import fr from './locales/fr.json' with { type: 'json' };
import it from './locales/it.json' with { type: 'json' };
import tr from './locales/tr.json' with { type: 'json' };

const LOCALES = { en, de, es, fr, it, tr };
const STORAGE_KEY = 'openwin-lang-v1';
const DEFAULT_LANGUAGE = 'en';

const listeners = new Set();
let current = DEFAULT_LANGUAGE;

function readStoredLanguage() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function detectLanguage(preferences) {
  for (const tag of preferences) {
    const base = tag.toLowerCase().split('-')[0];
    if (Object.hasOwn(LOCALES, base)) {
      return base;
    }
  }

  return DEFAULT_LANGUAGE;
}

export function getLanguage() {
  return current;
}

export function t(key, vars) {
  const value = LOCALES[current][key] ?? LOCALES[DEFAULT_LANGUAGE][key];
  if (value === undefined) {
    console.warn(`Missing translation key: ${key}`);
    return key;
  }

  if (!vars) {
    return value;
  }

  return value.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}

export function countLabel(count) {
  const form = new Intl.PluralRules(current).select(count);
  const formKey = `count.app.${form}`;
  if (LOCALES[current][formKey] !== undefined || LOCALES[DEFAULT_LANGUAGE][formKey] !== undefined) {
    return t(formKey, { count });
  }
  return t('count.app.other', { count });
}

function applyStaticTranslations() {
  document.documentElement.lang = current;

  for (const element of document.querySelectorAll('[data-i18n]')) {
    element.textContent = t(element.dataset.i18n);
  }

  for (const element of document.querySelectorAll('[data-i18n-aria-label]')) {
    element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel));
  }
}

export function onLanguageChange(listener) {
  listeners.add(listener);
}

export function initI18n(languageSelect) {
  const stored = readStoredLanguage();
  languageSelect.value = Object.hasOwn(LOCALES, stored) ? stored : 'auto';

  function applyLanguage() {
    const code = languageSelect.value;
    const detected = detectLanguage(navigator.languages || [navigator.language]);
    current = code === 'auto' ? detected : code;
    applyStaticTranslations();
    languageSelect.options[0].textContent = `${t('language.auto')} (${detected.toUpperCase()})`;
    languageSelect.querySelector('optgroup').label = t('language.ai');
    for (const listener of listeners) {
      listener();
    }
  }

  applyLanguage();
  languageSelect.addEventListener('change', () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, languageSelect.value);
    } catch {
    }
    applyLanguage();
  });

  window.addEventListener('languagechange', () => {
    if (languageSelect.value === 'auto') {
      applyLanguage();
    }
  });
}
