import appData from './data/apps.json';
import presetData from './data/presets.json';
import { appText } from './app-text.js';
import { copyText } from './clipboard.js';
import { isSafeHttpUrl, isValidApp } from './catalog.js';
import { buildCommandText } from './install-commands.js';
import { buildInstallerScript } from './installer-script.js';
import { tokenizePowerShell } from './highlight.js';
import { countLabel, getLanguage, initI18n, t, onLanguageChange } from './i18n.js';
import { buildReportUrl } from './report.js';
import { buildSearchText, matchesQuery, normalize, tokenize } from './search.js';
import { buildAppsHash, parseAppsHash } from './share.js';
import { getTheme } from './theme.js';

const ICON_BASE = import.meta.env.BASE_URL || './';
const STORAGE_KEY = 'openwin-selection-v1';
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const categoryIcons = {
  browsers: 'globe',
  communications: 'messages-square',
  development: 'code-xml',
  documents: 'file-text',
  games: 'gamepad-2',
  microsoft: 'panels-top-left',
  multimedia: 'clapperboard',
  pro: 'pen-tool',
  selfhosted: 'server',
  system: 'cpu',
  utilities: 'wrench'
};
const presetIcons = { fresh: 'monitor', developer: 'terminal', gaming: 'gamepad-2', student: 'graduation-cap' };

const categories = Array.isArray(appData.categories)
  ? appData.categories.filter(
      (category) =>
        category &&
        typeof category.id === 'string' &&
        category.id.trim() !== '' &&
        typeof category.name === 'string' &&
        category.name.trim() !== ''
    )
  : [];
const categoryIds = new Set(categories.map((category) => category.id));
const rawApps = Array.isArray(appData.apps) ? appData.apps : [];
const apps = rawApps.filter((app) => {
  const isValid = isValidApp(app, categoryIds);

  if (!isValid) {
    console.warn('Skipping invalid catalog entry:', app);
  }

  return isValid;
});

const byId = new Map(apps.map((app) => [app.id, app]));
function categoryLabel(id) {
  return t(`category.${id}`);
}

const categoryCounts = new Map(
  categories.map((category) => [
    category.id,
    apps.filter((app) => app.category === category.id).length
  ])
);
const rawPresets = Array.isArray(presetData) ? presetData : [];
const presets = rawPresets
  .filter((preset) => preset && typeof preset.id === 'string' && Array.isArray(preset.apps))
  .map((preset) => ({
    id: preset.id,
    apps: [...new Set(preset.apps)].filter((id) => byId.has(id))
  }))
  .filter((preset) => preset.apps.length > 0);

function byIdElement(id) {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing element #${id}`);
  }
  return element;
}

const elements = {
  themeToggle: byIdElement('themeToggle'),
  searchInput: byIdElement('searchInput'),
  categorySelect: byIdElement('categorySelect'),
  categoryRail: byIdElement('categoryRail'),
  resultCount: byIdElement('resultCount'),
  presetBar: byIdElement('presetBar'),
  selectAllBtn: byIdElement('selectAllBtn'),
  clearSelectionBtn: byIdElement('clearSelectionBtn'),
  selectionStatus: byIdElement('selectionStatus'),
  categoryColumns: byIdElement('categoryColumns'),
  emptyState: byIdElement('emptyState'),
  emptyMessage: byIdElement('emptyMessage'),
  clearSearch: byIdElement('clearSearch'),
  installSection: byIdElement('install'),
  installSummary: byIdElement('installSummary'),
  installEmpty: byIdElement('installEmpty'),
  installNote: byIdElement('installNote'),
  copyBtn: byIdElement('copyBtn'),
  shareBtn: byIdElement('shareBtn'),
  actionStatus: byIdElement('actionStatus'),
  commandPanel: byIdElement('commandPanel'),
  commandPreview: byIdElement('commandPreview'),
  modeCommandsBtn: byIdElement('modeCommandsBtn'),
  modeScriptBtn: byIdElement('modeScriptBtn'),
  modeHint: byIdElement('modeHint'),
  copyCommandsLabel: byIdElement('copyCommandsLabel'),
  copyScriptLabel: byIdElement('copyScriptLabel'),
  stickyBar: byIdElement('stickyBar'),
  stickyCount: byIdElement('stickyCount'),
  stickyStatus: byIdElement('stickyStatus'),
  stickyCopyBtn: byIdElement('stickyCopyBtn'),
  appDialog: byIdElement('appDialog'),
  dialogClose: byIdElement('dialogClose'),
  dialogIcon: byIdElement('dialogIcon'),
  dialogName: byIdElement('dialogName'),
  dialogPublisher: byIdElement('dialogPublisher'),
  dialogSource: byIdElement('dialogSource'),
  dialogPreview: byIdElement('dialogPreview'),
  dialogDesc: byIdElement('dialogDesc'),
  dialogId: byIdElement('dialogId'),
  dialogCopyId: byIdElement('dialogCopyId'),
  dialogCopyStatus: byIdElement('dialogCopyStatus'),
  dialogCategory: byIdElement('dialogCategory'),
  dialogVerified: byIdElement('dialogVerified'),
  dialogReport: byIdElement('dialogReport'),
  dialogHome: byIdElement('dialogHome'),
  dialogToggle: byIdElement('dialogToggle'),
  dialogToggleIcon: byIdElement('dialogToggleIcon'),
  dialogToggleLabel: byIdElement('dialogToggleLabel'),
  supportBtn: byIdElement('supportBtn'),
  supportDialog: byIdElement('supportDialog'),
  supportClose: byIdElement('supportClose'),
  supportStatus: byIdElement('supportStatus'),
  languageSelect: byIdElement('languageSelect'),
  catalogFootnote: byIdElement('catalogFootnote')
};

const selected = new Set();
const checkboxById = new Map();
const rowRecords = [];
const categoryStates = [];

let activeDialogId = null;
let installSectionVisible = false;
let statusTimer = null;
let selectionStatusTimer = null;
let dialogStatusTimer = null;
let supportStatusTimer = null;
let previewTimer = null;
let installMode = 'commands';

function iconUrl(app) {
  return `${ICON_BASE}${app.icon}`;
}

function uiIconUrl(name) {
  return `${ICON_BASE}icons/ui.svg#${name}`;
}

function createUiIcon(name) {
  const icon = document.createElementNS(SVG_NAMESPACE, 'svg');
  icon.classList.add('ui-icon');
  icon.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NAMESPACE, 'use');
  use.setAttribute('href', uiIconUrl(name));
  icon.append(use);
  return icon;
}

function createIcon(app, className) {
  const wrap = document.createElement('span');
  wrap.className = className;

  const image = document.createElement('img');
  image.src = iconUrl(app);
  image.alt = '';
  image.width = 16;
  image.height = 16;
  image.loading = 'lazy';
  image.decoding = 'async';

  const fallback = document.createElement('span');
  fallback.className = 'icon-fallback';
  fallback.textContent = app.name.trim().charAt(0).toUpperCase();
  fallback.hidden = true;

  image.addEventListener('error', () => {
    image.hidden = true;
    fallback.hidden = false;
  });

  wrap.append(image, fallback);
  return wrap;
}

function createAppRow(app, index, text) {
  const row = document.createElement('li');
  row.className = 'app-row';
  row.dataset.id = app.id;

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'app-check';
  checkbox.setAttribute('aria-label', app.name);
  checkbox.dataset.id = app.id;

  const label = document.createElement('label');
  label.className = 'app-select';
  label.append(checkbox);

  const name = document.createElement('span');
  name.className = 'app-name';
  name.textContent = app.name;

  const summary = document.createElement('span');
  summary.className = 'app-summary';
  summary.id = `app-summary-${index}`;
  summary.textContent = text.summary;

  const title = document.createElement('span');
  title.className = 'app-title';
  title.append(name);

  const identity = document.createElement('span');
  identity.className = 'app-identity';
  identity.append(title, summary);

  if (app.preview && !/\bbeta\b/i.test(app.name)) {
    const badge = document.createElement('span');
    badge.className = 'app-badge';
    badge.textContent = t('dialog.preview');
    title.append(badge);
  }

  const info = document.createElement('button');
  info.type = 'button';
  info.className = 'info-btn';
  info.dataset.id = app.id;
  info.setAttribute('aria-haspopup', 'dialog');

  const detailsLabel = t('details.aria', { name: app.name });
  info.setAttribute('aria-label', detailsLabel);
  info.title = detailsLabel;

  info.setAttribute('aria-describedby', summary.id);
  info.append(createIcon(app, 'icon-wrap'), identity, createUiIcon('chevron-right'));

  row.append(label, info);
  checkboxById.set(app.id, checkbox);
  return row;
}

function renderCatalog() {
  const fragment = document.createDocumentFragment();

  for (const category of categories) {
    const categoryApps = apps.filter((app) => app.category === category.id);
    const section = document.createElement('section');
    section.className = 'category';
    section.id = `category-${category.id}`;

    const heading = document.createElement('h2');
    const label = document.createElement('span');
    label.dataset.i18n = `category.${category.id}`;
    label.textContent = categoryLabel(category.id);
    heading.append(createUiIcon(categoryIcons[category.id] ?? 'layout-grid'), label);

    const count = document.createElement('span');
    count.className = 'cat-count';
    count.textContent = String(categoryApps.length);
    heading.append(' ', count);

    const list = document.createElement('ul');
    list.className = 'app-list';

    const records = categoryApps.map((app) => {
      const text = appText(app, getLanguage());
      const row = createAppRow(app, rowRecords.length, text);
      const record = {
        row,
        app,
        categoryName: category.name,
        searchText: buildSearchText(app, category.name, text)
      };
      rowRecords.push(record);
      list.append(row);
      return record;
    });

    section.append(heading, list);
    categoryStates.push({ id: category.id, section, count, total: records.length, records });
    fragment.append(section);
  }

  elements.categoryColumns.replaceChildren(fragment);
}

function renderPresets() {
  for (const preset of presets) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'preset-button';
    button.dataset.preset = preset.id;
    const label = document.createElement('span');
    label.textContent = t(`preset.${preset.id}`);
    button.append(createUiIcon(presetIcons[preset.id] ?? 'layout-grid'), label);
    elements.presetBar.append(button);
  }
}

function createCategoryChip(categoryId, label, count, activeId) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'category-chip';
  button.dataset.category = categoryId;
  button.classList.toggle('is-active', categoryId === activeId);
  button.setAttribute('aria-pressed', String(categoryId === activeId));

  const text = document.createElement('span');
  text.className = 'chip-label';
  text.textContent = label;

  const total = document.createElement('span');
  total.className = 'chip-count';
  total.textContent = String(count);

  button.append(createUiIcon(categoryIcons[categoryId] ?? 'layout-grid'), text, total);
  return button;
}

function renderCategoryRail() {
  const activeId = elements.categorySelect.value;
  const fragment = document.createDocumentFragment();

  fragment.append(createCategoryChip('', t('filter.all'), apps.length, activeId));

  for (const category of categories) {
    fragment.append(
      createCategoryChip(
        category.id,
        categoryLabel(category.id),
        categoryCounts.get(category.id) || 0,
        activeId
      )
    );
  }

  elements.categoryRail.replaceChildren(fragment);
}

function syncCategoryChips() {
  const activeId = elements.categorySelect.value;

  for (const chip of elements.categoryRail.querySelectorAll('.category-chip')) {
    const isActive = chip.dataset.category === activeId;
    chip.classList.toggle('is-active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));
  }
}

function showSelectionStatus(message) {
  elements.selectionStatus.textContent = message;
  window.clearTimeout(selectionStatusTimer);
  selectionStatusTimer = window.setTimeout(() => {
    elements.selectionStatus.textContent = '';
  }, 6000);
}

function clearSelectionStatus() {
  window.clearTimeout(selectionStatusTimer);
  elements.selectionStatus.textContent = '';
}

function updateSelectionTools() {
  const categoryId = elements.categorySelect.value;
  const categoryName = categoryId ? categoryLabel(categoryId) : '';
  const hasSearch = tokenize(elements.searchInput.value).length > 0;

  elements.selectAllBtn.disabled = visibleRecords().length === 0;
  elements.clearSelectionBtn.disabled = selected.size === 0;
  elements.selectAllBtn.textContent = categoryName && !hasSearch
    ? t('selection.selectCategory', { category: categoryName })
    : t('selection.selectAll');
}

function selectedApps() {
  return apps.filter((app) => selected.has(app.id));
}

function visibleRecords() {
  return rowRecords.filter((record) => !record.row.hidden);
}

function addSelection(ids) {
  let added = 0;

  for (const id of ids) {
    if (!selected.has(id) && byId.has(id)) {
      selected.add(id);
      added += 1;
    }
  }

  if (added > 0) {
    updateSelectionUI();
    persistSelection();
    syncUrl();
  }

  return added;
}

function clearSelection() {
  if (selected.size === 0) {
    return;
  }

  selected.clear();
  updateSelectionUI();
  persistSelection();
  syncUrl();
}

function persistSelection() {
  const ids = selectedApps().map((app) => app.id);

  try {
    if (ids.length === 0) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    }
  } catch {
  }
}

function shareUrlFor(ids) {
  const url = new URL(window.location.href);
  url.hash = buildAppsHash(ids);
  return url.toString();
}

function syncUrl() {
  try {
    const nextUrl = shareUrlFor(selectedApps().map((app) => app.id));
    if (nextUrl !== window.location.href) {
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
  }
}

function restoreSelectionFromUrl() {
  const nextSelection = readHashSelection();
  if (nextSelection === null) {
    return;
  }

  selected.clear();
  for (const id of nextSelection) {
    if (byId.has(id)) {
      selected.add(id);
    }
  }

  updateSelectionUI();
  persistSelection();
}

function readStoredSelection() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function readHashSelection() {
  return parseAppsHash(window.location.hash, (id) => byId.has(id));
}

function clearStatus() {
  window.clearTimeout(statusTimer);
  for (const status of [elements.actionStatus, elements.stickyStatus]) {
    status.textContent = '';
    status.classList.remove('is-error');
  }
}

function showStatus(message, isError = false, status = elements.actionStatus) {
  clearStatus();
  status.textContent = message;
  status.classList.toggle('is-error', isError);
  statusTimer = window.setTimeout(clearStatus, 7000);
}

function updateStickyBar() {
  const isVisible = selected.size > 0 && !installSectionVisible;
  elements.stickyBar.hidden = !isVisible;
  document.body.classList.toggle('has-sticky-bar', isVisible);
}

function updateDialogToggle() {
  if (!activeDialogId) {
    return;
  }

  const isSelected = selected.has(activeDialogId);
  elements.dialogToggleLabel.textContent = isSelected ? t('dialog.remove') : t('dialog.add');
  elements.dialogToggleIcon.setAttribute('href', uiIconUrl(isSelected ? 'minus' : 'plus'));
  elements.dialogToggle.classList.toggle('button-primary', !isSelected);
  elements.dialogToggle.classList.toggle('button-secondary', isSelected);
}

function updateSelectionUI() {
  const list = selectedApps();
  const count = list.length;
  const label = countLabel(count);

  for (const [id, checkbox] of checkboxById) {
    const isSelected = selected.has(id);
    checkbox.checked = isSelected;
    const row = checkbox.closest('.app-row');
    if (row) {
      row.classList.toggle('is-selected', isSelected);
    }
  }

  elements.installSummary.textContent =
    count === 0 ? t('summary.none') : t('summary.ready', { count: label });
  elements.copyBtn.disabled = count === 0;
  elements.shareBtn.disabled = count === 0;
  elements.commandPanel.hidden = count === 0;
  elements.installEmpty.hidden = count > 0;
  elements.installNote.hidden = count === 0;
  elements.stickyCount.textContent = label;
  syncInstallModeUI();

  if (count === 0) {
    window.clearTimeout(previewTimer);
    elements.commandPreview.textContent = '';
  } else {
    schedulePreview(list);
  }

  updateStickyBar();
  updateDialogToggle();
  updateSelectionTools();
  clearStatus();
}

function buildInstallText(list, mode = installMode) {
  return mode === 'script' ? buildInstallerScript(list) : buildCommandText(list);
}

function syncInstallModeUI() {
  const isScript = installMode === 'script';
  elements.modeCommandsBtn.setAttribute('aria-pressed', String(!isScript));
  elements.modeScriptBtn.setAttribute('aria-pressed', String(isScript));
  elements.modeCommandsBtn.classList.toggle('is-active', !isScript);
  elements.modeScriptBtn.classList.toggle('is-active', isScript);
  elements.copyCommandsLabel.hidden = isScript;
  elements.copyScriptLabel.hidden = !isScript;
  elements.modeHint.textContent = t(isScript ? 'mode.scriptHint' : 'mode.commandsHint');
  elements.installNote.textContent = t(isScript ? 'install.note.script' : 'install.note.commands');
}

function setInstallMode(mode) {
  if ((mode !== 'commands' && mode !== 'script') || mode === installMode) {
    return;
  }

  installMode = mode;
  clearStatus();
  syncInstallModeUI();

  const list = selectedApps();
  if (list.length > 0) {
    renderPreview(buildInstallText(list));
  }
}

function schedulePreview(list) {
  window.clearTimeout(previewTimer);
  previewTimer = window.setTimeout(() => {
    renderPreview(buildInstallText(list));
  }, 80);
}

function renderPreview(script) {
  const fragment = document.createDocumentFragment();

  for (const token of tokenizePowerShell(script)) {
    if (token.type === 'plain') {
      fragment.append(document.createTextNode(token.text));
      continue;
    }

    const span = document.createElement('span');
    span.className = `tok-${token.type}`;
    span.textContent = token.text;
    fragment.append(span);
  }

  elements.commandPreview.replaceChildren(fragment);
}

function setSelection(id, shouldSelect) {
  if (!byId.has(id)) {
    return;
  }

  if (shouldSelect) {
    selected.add(id);
  } else {
    selected.delete(id);
  }

  clearSelectionStatus();
  updateSelectionUI();
  persistSelection();
  syncUrl();
}

function applyFilter() {
  const tokens = tokenize(elements.searchInput.value);
  const selectedCategory = elements.categorySelect.value;
  const hasQuery = tokens.length > 0;
  const hasCategory = selectedCategory !== '';
  let matches = 0;

  for (const state of categoryStates) {
    if (hasCategory && state.id !== selectedCategory) {
      for (const record of state.records) {
        record.row.hidden = true;
      }
      state.section.hidden = true;
      state.count.textContent = String(state.total);
      continue;
    }

    const categoryText = normalize(categoryLabel(state.id));
    const appTokens = tokens.filter((token) => !categoryText.includes(token));
    let categoryMatches = 0;

    for (const record of state.records) {
      const isMatch = matchesQuery(record.searchText, appTokens);
      record.row.hidden = !isMatch;
      if (isMatch) {
        categoryMatches += 1;
      }
    }

    state.section.hidden = categoryMatches === 0;
    state.count.textContent = hasQuery
      ? `${categoryMatches}/${state.total}`
      : String(state.total);
    matches += categoryMatches;
  }

  elements.emptyState.hidden = matches !== 0;

  if (hasQuery) {
    elements.emptyMessage.textContent = t('empty.titleQuery', {
      query: elements.searchInput.value.trim()
    });
  } else if (hasCategory) {
    elements.emptyMessage.textContent = t('empty.titleFilter');
  } else {
    elements.emptyMessage.textContent = t('empty.title');
  }

  elements.resultCount.textContent =
    hasQuery || hasCategory
      ? t('result.matched', { matched: matches, total: apps.length })
      : countLabel(apps.length);

  syncCategoryChips();
  updateSelectionTools();
}

function safeHttpUrl(value) {
  if (!isSafeHttpUrl(value)) {
    return null;
  }

  return new URL(value).href;
}

function openDetails(app) {
  activeDialogId = app.id;
  window.clearTimeout(dialogStatusTimer);
  elements.dialogCopyStatus.textContent = '';
  elements.dialogIcon.replaceChildren(createIcon(app, 'dialog-icon-wrap'));
  elements.dialogName.textContent = app.name;
  elements.dialogPublisher.textContent = app.publisher || t('dialog.unknown');
  elements.dialogSource.textContent =
    app.source === 'msstore' ? t('dialog.source.msstore') : t('dialog.source.winget');
  elements.dialogPreview.hidden = !app.preview;
  elements.dialogPreview.textContent = app.preview ? t('dialog.preview') : '';
  elements.dialogDesc.textContent = appText(app, getLanguage()).description;
  elements.dialogId.textContent = app.id;
  elements.dialogCategory.textContent = categoryLabel(app.category);
  const verified = catalogVerifiedLabel();
  elements.dialogVerified.textContent = verified;
  elements.dialogReport.href = buildReportUrl(app, verified);

  const homepage = safeHttpUrl(app.homepage);
  elements.dialogHome.hidden = !homepage;
  if (homepage) {
    elements.dialogHome.href = homepage;
  } else {
    elements.dialogHome.removeAttribute('href');
  }

  updateDialogToggle();
  elements.appDialog.showModal();
  document.body.classList.add('dialog-open');
}

async function copyCommand(event) {
  const fromStickyBar = event.currentTarget === elements.stickyCopyBtn;
  const list = selectedApps();
  if (list.length === 0) {
    return;
  }

  const mode = fromStickyBar ? 'commands' : installMode;
  const copied = await copyText(buildInstallText(list, mode));
  if (copied && fromStickyBar && !elements.stickyBar.hidden) {
    showStatus(t('status.stickyCopied'), false, elements.stickyStatus);
    return;
  }

  const isScript = mode === 'script';
  showStatus(
    copied
      ? t(isScript ? 'status.copied.script' : 'status.copied.commands', {
          count: countLabel(list.length)
        })
      : t(isScript ? 'status.copyFailed.script' : 'status.copyFailed.commands'),
    !copied
  );
  if (!copied) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    elements.commandPreview.scrollIntoView({
      block: 'center',
      behavior: reduceMotion ? 'auto' : 'smooth'
    });
  }
}

async function shareSelection() {
  const list = selectedApps();
  if (list.length === 0) {
    return;
  }

  const copied = await copyText(shareUrlFor(list.map((app) => app.id)));
  showStatus(copied ? t('status.shareCopied') : t('status.shareFailed'), !copied);
}

function initializeSelection() {
  const hashSelection = readHashSelection();
  const storedSelection = readStoredSelection();
  const initialSelection = hashSelection ?? storedSelection ?? [];

  for (const id of initialSelection) {
    if (byId.has(id)) {
      selected.add(id);
    }
  }

  updateSelectionUI();

  if (initialSelection.length > 0) {
    syncUrl();
  }

  window.addEventListener('popstate', restoreSelectionFromUrl);
  window.addEventListener('hashchange', restoreSelectionFromUrl);
}

function initializeLanguage() {
  initI18n(elements.languageSelect);

  function syncThemeLabel() {
    const label = t(getTheme() === 'light' ? 'theme.dark' : 'theme.light');
    elements.themeToggle.setAttribute('aria-label', label);
    elements.themeToggle.title = label;
  }

  window.addEventListener('openwin:themechange', syncThemeLabel);
  syncThemeLabel();

  onLanguageChange(() => {
    syncThemeLabel();
    elements.searchInput.placeholder = t('search.placeholder');
    elements.resultCount.textContent = countLabel(apps.length);

    for (const record of rowRecords) {
      const text = appText(record.app, getLanguage());
      record.row.querySelector('.app-summary').textContent = text.summary;
      record.searchText = buildSearchText(record.app, record.categoryName, text);
      const info = record.row.querySelector('.info-btn');
      if (info) {
        const label = t('details.aria', { name: record.app.name });
        info.setAttribute('aria-label', label);
        info.title = label;
      }

      const badge = record.row.querySelector('.app-badge');
      if (badge) {
        badge.textContent = t('dialog.preview');
      }
    }

    for (const button of elements.presetBar.querySelectorAll('.preset-button')) {
      button.querySelector('span').textContent = t(`preset.${button.dataset.preset}`);
    }

    renderCategoryRail();

    if (activeDialogId) {
      const app = byId.get(activeDialogId);
      if (app) {
        elements.dialogCategory.textContent = categoryLabel(app.category);
        elements.dialogDesc.textContent = appText(app, getLanguage()).description;
        const verified = catalogVerifiedLabel();
        elements.dialogVerified.textContent = verified;
        elements.dialogReport.href = buildReportUrl(app, verified);
      }
    }

    initializeFooter();
    updateSelectionUI();
    applyFilter();
  });
}

function initializeSupport() {
  elements.supportBtn.addEventListener('click', () => {
    window.clearTimeout(supportStatusTimer);
    elements.supportStatus.textContent = '';
    elements.supportStatus.classList.remove('is-error');
    elements.supportDialog.showModal();
    document.body.classList.add('dialog-open');
  });

  elements.supportClose.addEventListener('click', () => {
    elements.supportDialog.close();
  });

  elements.supportDialog.addEventListener('click', (event) => {
    if (event.target !== elements.supportDialog) {
      return;
    }

    const rect = elements.supportDialog.getBoundingClientRect();
    const clickedBackdrop =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;

    if (clickedBackdrop) {
      elements.supportDialog.close();
    }
  });

  elements.supportDialog.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
    window.clearTimeout(supportStatusTimer);
  });

  elements.supportDialog.querySelectorAll('[data-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      const code = document.getElementById(button.dataset.copy);
      if (!code) {
        return;
      }

      const copied = await copyText(code.textContent);
      elements.supportStatus.textContent = copied ? t('support.copied') : t('support.copyFailed');
      elements.supportStatus.classList.toggle('is-error', !copied);
      window.clearTimeout(supportStatusTimer);
      supportStatusTimer = window.setTimeout(() => {
        elements.supportStatus.textContent = '';
        elements.supportStatus.classList.remove('is-error');
      }, 4000);
    });
  });
}

function catalogVerifiedLabel() {
  const meta = appData.meta || {};
  const verified = new Date(`${meta.verifiedOn || ''}T00:00:00Z`);

  return Number.isNaN(verified.getTime())
    ? meta.verifiedOn || t('footnote.unknown')
    : new Intl.DateTimeFormat(getLanguage(), {
        dateStyle: 'long',
        timeZone: 'UTC'
      }).format(verified);
}

function initializeFooter() {
  const meta = appData.meta || {};

  elements.catalogFootnote.textContent = t('footnote.text', {
    apps: apps.length,
    categories: categories.length,
    version: meta.wingetVersion || t('footnote.unknown'),
    date: catalogVerifiedLabel()
  });
}

function initializeSearch() {
  elements.searchInput.placeholder = t('search.placeholder');
  elements.resultCount.textContent = countLabel(apps.length);

  for (const category of categories) {
    const option = document.createElement('option');
    option.value = category.id;
    option.dataset.i18n = `category.${category.id}`;
    option.textContent = categoryLabel(category.id);
    elements.categorySelect.append(option);
  }

  renderCategoryRail();

  elements.searchInput.addEventListener('input', applyFilter);
  elements.categorySelect.addEventListener('change', applyFilter);

  elements.categoryRail.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const chip = target ? target.closest('.category-chip') : null;

    if (!chip) {
      return;
    }

    elements.categorySelect.value = chip.dataset.category || '';
    applyFilter();
  });

  elements.clearSearch.addEventListener('click', () => {
    elements.searchInput.value = '';
    elements.categorySelect.value = '';
    applyFilter();
    elements.searchInput.focus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const target = event.target instanceof HTMLElement ? event.target : null;
    const isEditing =
      target && (target.matches('input, textarea, select') || target.isContentEditable);

    if (
      event.key === '/' &&
      !isEditing &&
      !elements.appDialog.open &&
      !elements.supportDialog.open
    ) {
      event.preventDefault();
      elements.searchInput.focus();
      elements.searchInput.select();
      return;
    }

    if (event.key === 'Escape' && document.activeElement === elements.searchInput) {
      if (elements.searchInput.value !== '') {
        elements.searchInput.value = '';
        applyFilter();
      } else {
        elements.searchInput.blur();
      }
    }
  });
}

function initializeSelectionEvents() {
  elements.categoryColumns.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.classList.contains('app-check')) {
      return;
    }
    setSelection(target.dataset.id, target.checked);
  });

  elements.categoryColumns.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target ? target.closest('.info-btn') : null;
    if (!button) {
      return;
    }

    const app = byId.get(button.dataset.id);
    if (app) {
      openDetails(app);
    }
  });

  elements.copyBtn.addEventListener('click', copyCommand);
  elements.shareBtn.addEventListener('click', shareSelection);
  elements.stickyCopyBtn.addEventListener('click', copyCommand);
  elements.modeCommandsBtn.addEventListener('click', () => setInstallMode('commands'));
  elements.modeScriptBtn.addEventListener('click', () => setInstallMode('script'));

  elements.presetBar.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target ? target.closest('.preset-button') : null;
    if (!button) {
      return;
    }

    const preset = presets.find((item) => item.id === button.dataset.preset);
    if (!preset) {
      return;
    }

    const name = t(`preset.${preset.id}`);
    const added = addSelection(preset.apps);
    showSelectionStatus(
      added > 0
        ? t('preset.applied', { count: countLabel(added), preset: name })
        : t('preset.already', { preset: name })
    );
  });

  elements.selectAllBtn.addEventListener('click', () => {
    const added = addSelection(visibleRecords().map((record) => record.app.id));
    showSelectionStatus(
      added > 0
        ? t('selection.added', { count: countLabel(added) })
        : t('selection.allSelected')
    );
  });

  elements.clearSelectionBtn.addEventListener('click', () => {
    if (selected.size === 0) {
      return;
    }

    clearSelection();
    showSelectionStatus(t('selection.cleared'));
  });

  elements.appDialog.addEventListener('click', (event) => {
    if (event.target !== elements.appDialog) {
      return;
    }

    const rect = elements.appDialog.getBoundingClientRect();
    const clickedBackdrop =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;

    if (clickedBackdrop) {
      elements.appDialog.close();
    }
  });

  elements.dialogClose.addEventListener('click', () => {
    elements.appDialog.close();
  });

  elements.appDialog.addEventListener('close', () => {
    activeDialogId = null;
    document.body.classList.remove('dialog-open');
    window.clearTimeout(dialogStatusTimer);
  });

  elements.dialogToggle.addEventListener('click', () => {
    if (!activeDialogId) {
      return;
    }
    setSelection(activeDialogId, !selected.has(activeDialogId));
  });

  elements.dialogCopyId.addEventListener('click', async () => {
    if (!activeDialogId) {
      return;
    }

    const app = byId.get(activeDialogId);
    if (!app) {
      return;
    }

    const copied = await copyText(app.id);
    elements.dialogCopyStatus.textContent = copied ? t('status.idCopied') : t('status.idCopyFailed');
    window.clearTimeout(dialogStatusTimer);
    dialogStatusTimer = window.setTimeout(() => {
      elements.dialogCopyStatus.textContent = '';
    }, 4000);
  });
}

function initializeInstallObserver() {
  if (!('IntersectionObserver' in window)) {
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      installSectionVisible = entries.some((entry) => entry.isIntersecting);
      updateStickyBar();
    },
    { threshold: 0.05 }
  );

  observer.observe(elements.installSection);
}

initializeLanguage();
renderCatalog();
renderPresets();
initializeSearch();
initializeSelectionEvents();
initializeSupport();
initializeInstallObserver();
initializeFooter();
initializeSelection();
applyFilter();
