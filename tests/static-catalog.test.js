import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderStaticCatalog } from '../src/static-catalog.js';

const data = JSON.parse(readFileSync(new URL('../src/data/apps.json', import.meta.url), 'utf8'));

test('static catalog contains all curated packages and categories', () => {
  const html = renderStaticCatalog(data);
  assert.equal((html.match(/<li>/g) || []).length, data.apps.length);
  for (const app of data.apps) {
    assert.ok(html.includes(`href="./#apps=${encodeURIComponent(app.id)}"`), app.id);
  }
  assert.equal((html.match(/<section>/g) || []).length, data.categories.length);
});

test('static catalog escapes text and excludes invalid entries', () => {
  const app = { ...data.apps[0], name: '<script>&"test"', publisher: '<b>publisher</b>' };
  const html = renderStaticCatalog({ categories: data.categories, apps: [app, { ...app, id: 'bad/id' }] });
  assert.ok(html.includes('&lt;script&gt;&amp;&quot;test&quot;'));
  assert.ok(html.includes('&lt;b&gt;publisher&lt;/b&gt;'));
  assert.ok(!html.includes('<script>'));
  assert.equal((html.match(/<li>/g) || []).length, 1);
});
