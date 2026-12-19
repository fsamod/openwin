import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInstallerScript } from '../src/installer-script.js';

const brave = { id: 'Brave.Brave', name: 'Brave', source: 'winget' };
const chrome = { id: 'Google.Chrome', name: 'Chrome', source: 'winget' };
const whatsapp = { id: '9NKSQGP7F2NH', name: 'WhatsApp', source: 'msstore' };

test('returns an empty script when nothing is selected', () => {
  assert.equal(buildInstallerScript([]), '');
  assert.equal(buildInstallerScript(null), '');
});

test('lists every app with its name, package ID, and source', () => {
  const script = buildInstallerScript([brave, chrome, whatsapp]);

  assert.match(script, /Name = 'Brave'; Id = 'Brave\.Brave'; Source = 'winget'/);
  assert.match(script, /Name = 'Chrome'; Id = 'Google\.Chrome'; Source = 'winget'/);
  assert.match(script, /Name = 'WhatsApp'; Id = '9NKSQGP7F2NH'; Source = 'msstore'/);
});

test('asks for administrator rights exactly once', () => {
  const script = buildInstallerScript([brave, chrome, whatsapp]);

  assert.equal(script.match(/-Verb RunAs/g).length, 1);
  assert.equal(script.match(/Start-Process/g).length, 1);
  assert.match(script, /administrator rights once/);
});

test('runs winget silently with exact package IDs', () => {
  const script = buildInstallerScript([brave, chrome]);

  assert.match(script, /\$app\.Id/);
  assert.match(script, /\$app\.Source/);
  assert.equal(script.match(/'--silent'/g).length, 1);
  assert.equal(script.match(/'--exact'/g).length, 1);
  assert.equal(script.match(/'--accept-package-agreements'/g).length, 1);
  assert.equal(script.match(/'--accept-source-agreements'/g).length, 1);
  assert.equal(script.match(/'--disable-interactivity'/g).length, 1);
  assert.match(script, /System\.Diagnostics\.Process/);
  assert.match(script, /ReadToEndAsync/);
  assert.match(script, /\$proc\.ExitCode/);
  assert.match(script, /foreach \(\$app in \$apps\)/);
});

test('refreshes winget sources before installing', () => {
  const script = buildInstallerScript([brave, chrome]);

  assert.match(script, /source update --disable-interactivity/);
  assert.match(script, /Could not refresh sources/);
});

test('retries a failed app once and logs each attempt', () => {
  const script = buildInstallerScript([brave, chrome]);

  assert.match(script, /Invoke-WingetInstall/);
  assert.match(script, /\$maxAttempts = 2/);
  assert.match(script, /retrying in 2s/);
  assert.match(script, /attempt \{2\} exit \{3\}/);
  assert.match(script, /failed after ' \+ \$attempt/);
});

test('treats reboot-required exit codes as installed', () => {
  const script = buildInstallerScript([brave]);

  for (const code of ['-1978334967', '-1978334966', '-1978334965', '3010', '1641']) {
    assert.ok(script.includes(code), `handles exit code ${code}`);
  }

  assert.match(script, /installed, restart needed/);
  assert.match(script, /Restart Windows to finish installing/);
});

test('treats already-installed exit codes as success', () => {
  const script = buildInstallerScript([brave]);

  for (const code of ['-1978335189', '-1978335135', '-1978335148', '-1978334963']) {
    assert.ok(script.includes(code), `handles exit code ${code}`);
  }

  assert.match(script, /already installed/);
});

test('writes a temporary script and launches it elevated', () => {
  const script = buildInstallerScript([brave]);

  assert.match(script, /\$openwinScript = @'/);
  assert.match(script, /Set-Content -LiteralPath \$openwinPath/);
  assert.match(script, /New-Item -ItemType Directory/);
  assert.match(script, /-File "\{0\}"/);
});

test('shows progress, a summary, and the failure list', () => {
  const script = buildInstallerScript([brave, chrome, whatsapp]);

  assert.match(script, /Write-Progress/);
  assert.match(script, /'\[\+\]'/);
  assert.match(script, /Done in/);
  assert.match(script, /Not installed/);
  assert.match(script, /no installer/);
  assert.match(script, /already installed/);
  assert.match(script, /Get-Duration/);
  assert.match(script, /Read-Host 'Press Enter to close'/);
});

test('escapes single quotes in display names', () => {
  const script = buildInstallerScript([{ id: 'Example.App', name: "Bob's App", source: 'winget' }]);
  assert.match(script, /Name = 'Bob''s App'/);
});

test('rejects unsafe package IDs and unknown sources', () => {
  assert.throws(() => buildInstallerScript([{ id: 'Brave"; calc.exe', name: 'Bad', source: 'winget' }]), /Invalid package ID/);
  assert.throws(() => buildInstallerScript([{ id: 'Brave.Brave', name: 'Brave', source: 'chocolatey' }]), /Invalid package source/);
});

test('keeps the generated script ASCII only', () => {
  const script = buildInstallerScript([brave, chrome, whatsapp]);
  assert.match(script, /^[\x09\x0a\x0d\x20-\x7e]*$/);
});

test('starts directly with the elevated script payload', () => {
  const lines = buildInstallerScript([brave, chrome, whatsapp]).split('\n');

  assert.equal(lines[0], "$openwinScript = @'");
  assert.equal(lines[1], 'param([switch]$KeepOpen)');
});

test('contains no download or expression-evaluation commands', () => {
  const script = buildInstallerScript([brave, chrome, whatsapp]);

  for (const command of [
    'Invoke-WebRequest',
    'Invoke-Expression',
    'DownloadString',
    'DownloadFile',
    'Start-BitsTransfer',
    'curl ',
    'wget '
  ]) {
    assert.ok(!script.includes(command), `script should not contain ${command}`);
  }
});
