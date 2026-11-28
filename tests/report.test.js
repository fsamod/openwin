import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReportUrl } from '../src/report.js';

const brave = { id: 'Brave.Brave', name: 'Brave', source: 'winget' };

test('report link opens a pre-filled GitHub issue', () => {
  const url = new URL(buildReportUrl(brave, '23 November 2026'));

  assert.equal(url.origin + url.pathname, 'https://github.com/fsamod/openwin/issues/new');
  assert.equal(url.searchParams.get('title'), 'App problem: Brave (Brave.Brave)');

  const body = url.searchParams.get('body');
  assert.match(body, /^App: Brave$/m);
  assert.match(body, /^Package ID: Brave\.Brave$/m);
  assert.match(body, /^Source: winget$/m);
  assert.match(body, /^Catalog checked: 23 November 2026$/m);
});

test('report link carries Store packages and escapes special characters', () => {
  const url = new URL(
    buildReportUrl({ id: '9NKSQGP7F2NH', name: 'WhatsApp & Co', source: 'msstore' }, 'unknown')
  );

  assert.equal(url.searchParams.get('title'), 'App problem: WhatsApp & Co (9NKSQGP7F2NH)');
  assert.match(url.searchParams.get('body'), /^Source: msstore$/m);
  assert.match(url.searchParams.get('body'), /^Catalog checked: unknown$/m);
});
