import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (file) =>
  JSON.parse(readFileSync(path.join(projectRoot, 'src', 'data', file), 'utf8'));

const catalog = readJson('apps.json');
const presets = readJson('presets.json');
const english = JSON.parse(
  readFileSync(path.join(projectRoot, 'src', 'locales', 'en.json'), 'utf8')
);
const german = JSON.parse(
  readFileSync(path.join(projectRoot, 'src', 'locales', 'de.json'), 'utf8')
);
const appIds = new Set(catalog.apps.map((app) => app.id));

test('presets reference real catalog apps with no duplicates', () => {
  const seen = new Set();

  for (const preset of presets) {
    assert.match(preset.id, /^[a-z]+$/, `preset ID is simple: ${preset.id}`);
    assert.ok(!seen.has(preset.id), `duplicate preset ID: ${preset.id}`);
    seen.add(preset.id);

    assert.ok(Array.isArray(preset.apps), `${preset.id} has an app list`);
    assert.ok(preset.apps.length > 0, `${preset.id} is not empty`);
    assert.equal(
      new Set(preset.apps).size,
      preset.apps.length,
      `${preset.id} has no duplicate apps`
    );

    for (const id of preset.apps) {
      assert.ok(appIds.has(id), `${preset.id} references missing app: ${id}`);
    }
  }
});

test('presets cover the main setup scenarios and are translated', () => {
  assert.deepEqual(
    presets.map((preset) => preset.id),
    ['fresh', 'developer', 'gaming', 'student']
  );

  for (const preset of presets) {
    assert.ok(english[`preset.${preset.id}`], `en labels ${preset.id}`);
    assert.ok(german[`preset.${preset.id}`], `de labels ${preset.id}`);
  }
});
