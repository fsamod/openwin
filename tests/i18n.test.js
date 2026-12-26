import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectLanguage } from '../src/i18n.js';
import { appText } from '../src/app-text.js';
import catalog from '../src/data/apps.json' with { type: 'json' };

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const localesDir = path.join(projectRoot, 'src', 'locales');
const locales = Object.fromEntries(
  readdirSync(localesDir).filter((file) => file.endsWith('.json')).map((file) => [
    path.basename(file, '.json'),
    JSON.parse(readFileSync(path.join(localesDir, file), 'utf8'))
  ])
);
const english = locales.en;

function placeholders(value) {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

test('the language menu lists every locale', () => {
  const html = readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
  const codes = [...html.matchAll(/<option value="(\w+)" lang="/g)].map((match) => match[1]);
  assert.deepEqual(codes.sort(), Object.keys(locales).sort());
  for (const code of codes) {
    assert.equal(detectLanguage([code]), code);
  }
});

test('automatic language follows browser preference order and falls back to English', () => {
  assert.equal(detectLanguage(['tr-TR', 'en-US']), 'tr');
  assert.equal(detectLanguage(['ko-KR', 'es-MX', 'it']), 'es');
  assert.equal(detectLanguage(['ko-KR']), 'en');
  assert.equal(detectLanguage([]), 'en');
});

test('each picker language has a short summary and a full description for every app', () => {
  for (const code of Object.keys(locales)) {
    for (const app of catalog.apps) {
      const text = appText(app, code);
      const label = `${code}: ${app.id}`;
      assert.ok(text.summary.trim() && text.summary.length <= 36, label);
      assert.ok(text.description.trim() && text.description.length <= 220, label);
      if (code === 'en') {
        assert.equal(text, app, label);
      } else {
        assert.notEqual(text, app, label);
        assert.notEqual(text.description, app.description, label);
      }
    }
  }
});

test('missing app translations use the original catalog text', () => {
  const app = { id: 'Example.App', summary: 'Example', description: 'Example app.' };
  assert.equal(appText(app, 'tr'), app);
});

test('every locale covers the English keys and placeholders', () => {
  for (const [code, strings] of Object.entries(locales)) {
    assert.deepEqual(Object.keys(strings).sort(), Object.keys(english).sort(), code);
    for (const [key, value] of Object.entries(strings)) {
      assert.ok(value.trim().length > 0, `${code} has an empty value for ${key}`);
      assert.deepEqual(placeholders(value), placeholders(english[key]), `${code}: ${key}`);
    }
  }
});

test('plural forms exist for count.app in every locale', () => {
  for (const [code, strings] of Object.entries(locales)) {
    assert.ok(strings['count.app.one'], `${code} misses count.app.one`);
    assert.ok(strings['count.app.other'], `${code} misses count.app.other`);
  }
});
