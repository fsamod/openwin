import test from 'node:test';
import assert from 'node:assert/strict';
import { createTracker } from '../src/analytics.js';

test('the tracker is disabled without a GoatCounter URL', () => {
  let calls = 0;
  const track = createTracker('', { goatcounter: { count: () => calls++ } });

  assert.equal(track(), false);
  assert.equal(calls, 0);
});

test('the tracker sends one installer-copied event', () => {
  const events = [];
  const track = createTracker('https://openwin.goatcounter.com', {
    goatcounter: { count: (event) => events.push(event) }
  });

  assert.equal(track(), true);
  assert.deepEqual(events, [
    {
      path: 'installer-copied',
      title: 'Installer copied',
      event: true
    }
  ]);
});

test('the tracker stays quiet when count.js is blocked or not ready', () => {
  assert.equal(createTracker('https://openwin.goatcounter.com', {})(), false);
  assert.equal(
    createTracker('https://openwin.goatcounter.com', { goatcounter: {} })(),
    false
  );
});
