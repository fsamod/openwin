import appData from './data/apps.json';
import presetData from './data/presets.json';
import { copyText } from './clipboard.js';
import { isSafeHttpUrl, isValidApp } from './catalog.js';
import { buildInstallerScript } from './installer-script.js';
import { tokenizePowerShell } from './highlight.js';
import { countLabel, getLanguage, initI18n, t, onLanguageChange } from './i18n.js';
import { buildReportUrl } from './report.js';
import { buildSearchText, matchesQuery, tokenize } from './search.js';
import { buildAppsHash, parseAppsHash } from './share.js';

const ICON_BASE = import.meta.env.BASE_URL || './';
const STORAGE_KEY = 'openwin-selection-v1';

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
const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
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
  heroCount: byIdElement('heroCount'),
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
  stickyBar: byIdElement('stickyBar'),
  stickyCount: byIdElement('stickyCount'),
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
  dialogHomeRow: byIdElement('dialogHomeRow'),
  dialogHome: byIdElement('dialogHome'),
  dialogToggle: byIdElement('dialogToggle'),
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

function iconUrl(app) {
  return `${ICON_BASE}${app.icon}`;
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

function createAppRow(app, index) {
  const row = document.createElement('li');
  row.className = 'app-row';
  row.dataset.id = app.id;

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'app-check';
  checkbox.id = `app-check-${index}`;
  checkbox.dataset.id = app.id;

  const label = document.createElement('label');
  label.className = 'app-main';
  label.htmlFor = checkbox.id;
  label.title = app.name;

  const name = document.createElement('span');
  name.className = 'app-name';
  name.textContent = app.name;

  label.append(createIcon(app, 'icon-wrap'), name);

  if (app.preview) {
    const badge = document.createElement('span');
    badge.className = 'app-badge';
    badge.textContent = t('dialog.preview');
    label.append(badge);
  }

  const info = document.createElement('button');
  info.type = 'button';
  info.className = 'info-btn';
  info.dataset.id = app.id;

  const detailsLabel = t('details.aria', { name: app.name });
  info.setAttribute('aria-label', detailsLabel);
  info.title = detailsLabel;

  const glyph = document.createElement('span');
  glyph.className = 'info-glyph';
  glyph.setAttribute('aria-hidden', 'true');
  glyph.textContent = 'i';
  info.append(glyph);

  row.append(checkbox, label, info);
  checkboxById.set(app.id, checkbox);
  return row;
}

function getColumnCount() {
  if (window.matchMedia('(max-width: 560px)').matches) {
    return 1;
  }
  if (window.matchMedia('(max-width: 820px)').matches) {
    return 2;
  }
  if (window.matchMedia('(max-width: 1100px)').matches) {
    return 3;
  }
  return 4;
}

function renderCatalog() {
  elements.categoryColumns.replaceChildren();
  rowRecords.length = 0;
  checkboxById.clear();
  categoryStates.length = 0;

  const columnCount = getColumnCount();
  const columnGap = Number.parseFloat(
    window.getComputedStyle(elements.categoryColumns).columnGap || '0'
  );
  const containerWidth = elements.categoryColumns.clientWidth || 1192;
  const columnWidth = Math.max(
    180,
    (containerWidth - Math.max(0, columnGap) * (columnCount - 1)) / columnCount
  );
  const sections = [];

  for (const category of categories) {
    const categoryApps = apps.filter((app) => app.category === category.id);

    const section = document.createElement('section');
    section.className = 'category';
    section.id = `category-${category.id}`;

    const heading = document.createElement('h3');
    heading.id = `category-heading-${category.id}`;
    heading.append(category.name);

    const count = document.createElement('span');
    count.className = 'cat-count';
    count.textContent = String(categoryApps.length);
    heading.append(' ', count);

    const list = document.createElement('ul');
    list.className = 'app-list';

    const state = {
      id: category.id,
      section,
      count,
      total: categoryApps.length,
      records: []
    };

    categoryApps.forEach((app) => {
      const row = createAppRow(app, rowRecords.length);
      const record = { row, app, searchText: buildSearchText(app, category.name) };

      list.append(row);
      rowRecords.push(record);
      state.records.push(record);
    });

    section.append(heading, list);
    categoryStates.push(state);
    sections.push(state);
  }

  if (columnCount === 1) {
    const column = document.createElement('div');
    column.className = 'category-column';
    column.append(...sections.map((state) => state.section));
    elements.categoryColumns.append(column);
    return;
  }

  const measure = document.createElement('div');
  measure.style.position = 'fixed';
  measure.style.left = '-10000px';
  measure.style.top = '0';
  measure.style.width = `${columnWidth}px`;
  measure.style.visibility = 'hidden';
  measure.style.pointerEvents = 'none';
  document.body.append(measure);

  for (const state of sections) {
    measure.append(state.section);
  }

  const measured = sections.map((state, index) => ({
    state,
    index,
    height: state.section.getBoundingClientRect().height
  }));

  measure.remove();

  const columns = Array.from({ length: columnCount }, () => {
    const column = document.createElement('div');
    column.className = 'category-column';
    return column;
  });
  const columnHeights = new Array(columnCount).fill(0);
  const placements = new Map();
  const seedCount = Math.min(columnCount, measured.length);

  for (let index = 0; index < seedCount; index += 1) {
    placements.set(measured[index].index, index);
    columnHeights[index] += measured[index].height;
  }

  for (const item of measured
    .slice(seedCount)
    .sort((a, b) => b.height - a.height || a.index - b.index)) {
    let targetIndex = 0;

    for (let index = 1; index < columnHeights.length; index += 1) {
      if (columnHeights[index] < columnHeights[targetIndex]) {
        targetIndex = index;
      }
    }

    placements.set(item.index, targetIndex);
    columnHeights[targetIndex] += item.height;
  }

  for (const item of measured) {
    const targetIndex = placements.get(item.index);
    columns[targetIndex].append(item.state.section);
  }

  elements.categoryColumns.append(...columns);
}

function renderPresets() {
  for (const preset of presets) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'preset-button';
    button.dataset.preset = preset.id;
    button.textContent = t(`preset.${preset.id}`);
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

  button.append(text, total);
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
        category.name,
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
  const categoryName = categoryId ? categoryNames.get(categoryId) : '';

  elements.selectAllBtn.disabled = visibleRecords().length === 0;
  elements.clearSelectionBtn.disabled = selected.size === 0;
  elements.selectAllBtn.textContent = categoryName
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
  elements.actionStatus.textContent = '';
  elements.actionStatus.classList.remove('is-error');
}

function showStatus(message, isError = false) {
  elements.actionStatus.textContent = message;
  elements.actionStatus.classList.toggle('is-error', isError);
  window.clearTimeout(statusTimer);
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
  elements.dialogToggle.textContent = isSelected ? t('dialog.remove') : t('dialog.add');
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

function schedulePreview(list) {
  window.clearTimeout(previewTimer);
  previewTimer = window.setTimeout(() => {
    renderPreview(buildInstallerScript(list));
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

    let categoryMatches = 0;

    for (const record of state.records) {
      const isMatch = matchesQuery(record.searchText, tokens);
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
  elements.categoryColumns.classList.toggle('is-filtered', hasCategory);

  for (const column of elements.categoryColumns.children) {
    column.classList.toggle('is-empty', !column.querySelector('.category:not([hidden])'));
  }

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
  elements.dialogSource.classList.toggle('is-store', app.source === 'msstore');
  elements.dialogPreview.hidden = !app.preview;
  elements.dialogPreview.textContent = app.preview ? t('dialog.preview') : '';
  elements.dialogDesc.textContent = app.description;
  elements.dialogId.textContent = app.id;
  elements.dialogCategory.textContent = categoryNames.get(app.category) || app.category;
  const verified = catalogVerifiedLabel();
  elements.dialogVerified.textContent = verified;
  elements.dialogReport.href = buildReportUrl(app, verified);

  const homepage = safeHttpUrl(app.homepage);
  elements.dialogHomeRow.hidden = !homepage;
  if (homepage) {
    elements.dialogHome.href = homepage;
    elements.dialogHome.textContent = t('dialog.visit');
  } else {
    elements.dialogHome.removeAttribute('href');
    elements.dialogHome.textContent = '';
  }

  updateDialogToggle();
  elements.appDialog.showModal();
  document.body.classList.add('dialog-open');
}

async function copyCommand() {
  const list = selectedApps();
  if (list.length === 0) {
    return;
  }

  const copied = await copyText(buildInstallerScript(list));
  showStatus(
    copied
      ? t('status.copied', { count: countLabel(list.length) })
      : t('status.copyFailed'),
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

  onLanguageChange(() => {
    elements.searchInput.placeholder = t('search.placeholder', { count: apps.length });
    elements.resultCount.textContent = countLabel(apps.length);

    for (const record of rowRecords) {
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
      button.textContent = t(`preset.${button.dataset.preset}`);
    }

    renderCategoryRail();

    if (activeDialogId) {
      const app = byId.get(activeDialogId);
      if (app) {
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
  elements.heroCount.textContent = String(apps.length);
  elements.searchInput.placeholder = t('search.placeholder', { count: apps.length });
  elements.resultCount.textContent = countLabel(apps.length);

  for (const category of categories) {
    const option = document.createElement('option');
    option.value = category.id;
    option.textContent = category.name;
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

let activeColumnCount = getColumnCount();
let resizeTimer = null;

window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    const nextColumnCount = getColumnCount();
    if (nextColumnCount === activeColumnCount) {
      return;
    }

    activeColumnCount = nextColumnCount;
    renderCatalog();
    applyFilter();
    updateSelectionUI();
  }, 150);
});
