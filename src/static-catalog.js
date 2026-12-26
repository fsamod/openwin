import { isValidApp } from './catalog.js';

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

export function renderStaticCatalog(data) {
  const categories = data.categories;
  const categoryIds = new Set(categories.map((category) => category.id));
  const apps = data.apps.filter((app) => isValidApp(app, categoryIds));
  return categories.map((category) => {
    const items = apps.filter((app) => app.category === category.id);
    if (!items.length) return '';
    const links = items.map((app) => {
      const selection = encodeURIComponent(app.id);
      return `<li><a href="./#apps=${selection}">${escapeHtml(app.name)}</a> ${app.preview ? '(preview) ' : ''}(${escapeHtml(app.publisher)})<br>${escapeHtml(app.description)}<br><code>${escapeHtml(app.id)}</code> · ${escapeHtml(app.source)}</li>`;
    });
    return `<section><h2>${escapeHtml(category.name)} (${items.length})</h2><ul>${links.join('\n')}</ul></section>`;
  }).join('\n');
}
