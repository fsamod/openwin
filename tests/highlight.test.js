import test from 'node:test';
import assert from 'node:assert/strict';
import { tokenizePowerShell } from '../src/highlight.js';
import { buildInstallerScript } from '../src/installer-script.js';

const brave = { id: 'Brave.Brave', name: 'Brave', source: 'winget' };
const chrome = { id: 'Google.Chrome', name: 'Chrome', source: 'winget' };
const whatsapp = { id: '9NKSQGP7F2NH', name: 'WhatsApp', source: 'msstore' };

function join(tokens) {
  return tokens.map((token) => token.text).join('');
}

test('tokens always reconstruct the source exactly', () => {
  const sources = [
    '',
    'param([switch]$KeepOpen)',
    "$name = 'Bob''s app'",
    'Write-Host "Hello $name" -ForegroundColor Red',
    buildInstallerScript([brave, chrome, whatsapp])
  ];

  for (const source of sources) {
    assert.equal(join(tokenizePowerShell(source)), source);
  }
});

test('classifies keywords, cmdlets, variables, and parameters', () => {
  const tokens = tokenizePowerShell('foreach ($app in $apps) { Write-Host $app.Id -ForegroundColor Red }');
  const typed = (type) => tokens.filter((token) => token.type === type).map((token) => token.text);

  assert.deepEqual(typed('keyword'), ['foreach', 'in']);
  assert.deepEqual(typed('cmdlet'), ['Write-Host']);
  assert.deepEqual(typed('variable'), ['$app', '$apps', '$app']);
  assert.deepEqual(typed('parameter'), ['-ForegroundColor']);
});

test('keeps single quotes, doubled quotes, and double quotes intact', () => {
  const tokens = tokenizePowerShell("$a = 'it''s'; $b = \"say $a\"");
  const strings = tokens.filter((token) => token.type === 'string').map((token) => token.text);

  assert.deepEqual(strings, ["'it''s'", '"say $a"']);
});

test('marks here-string delimiters without swallowing the script', () => {
  const source = "$script = @'\nparam([switch]$KeepOpen)\nWrite-Host 'hi'\n'@\n$script";
  const tokens = tokenizePowerShell(source);
  const heres = tokens.filter((token) => token.type === 'here').map((token) => token.text);

  assert.deepEqual(heres, ["@'", "'@"]);
  assert.ok(tokens.some((token) => token.type === 'keyword' && token.text === 'param'));
  assert.ok(tokens.some((token) => token.type === 'cmdlet' && token.text === 'Write-Host'));
  assert.equal(join(tokens), source);
});

test('treats comments as comments', () => {
  const tokens = tokenizePowerShell('# note\n$value = 1');
  assert.equal(tokens[0].type, 'comment');
  assert.equal(tokens[0].text, '# note');
});
