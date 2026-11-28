const KEYWORDS = new Set([
  'param',
  'if',
  'else',
  'elseif',
  'foreach',
  'in',
  'try',
  'catch',
  'finally',
  'trap',
  'function',
  'return',
  'exit',
  'switch',
  'while',
  'for',
  'throw',
  'break',
  'continue'
]);

const CMDLETS = new Set([
  'write-host',
  'write-progress',
  'start-process',
  'new-object',
  'out-file',
  'get-command',
  'get-content',
  'get-date',
  'get-duration',
  'join-path',
  'test-path',
  'remove-item',
  'set-content',
  'read-host',
  'clear-host',
  'new-item',
  'start-sleep'
]);

export function tokenizePowerShell(source) {
  const tokens = [];
  let index = 0;
  let plain = '';

  function flush() {
    if (plain !== '') {
      tokens.push({ type: 'plain', text: plain });
      plain = '';
    }
  }

  function push(type, text) {
    flush();
    tokens.push({ type, text });
  }

  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];

    if (char === '@' && next === "'") {
      push('here', "@'");
      index += 2;
      continue;
    }

    if (
      char === "'" &&
      next === '@' &&
      (index === 0 || source[index - 1] === '\n' || source[index - 1] === '\r')
    ) {
      push('here', "'@");
      index += 2;
      continue;
    }

    if (char === "'") {
      let end = index + 1;
      while (end < source.length) {
        if (source[end] === "'") {
          if (source[end + 1] === "'") {
            end += 2;
            continue;
          }
          end += 1;
          break;
        }
        end += 1;
      }
      push('string', source.slice(index, end));
      index = end;
      continue;
    }

    if (char === '"') {
      let end = index + 1;
      while (end < source.length) {
        if (source[end] === '`') {
          end += 2;
          continue;
        }
        if (source[end] === '"') {
          if (source[end + 1] === '"') {
            end += 2;
            continue;
          }
          end += 1;
          break;
        }
        end += 1;
      }
      push('string', source.slice(index, end));
      index = end;
      continue;
    }

    if (char === '#') {
      let end = source.indexOf('\n', index);
      if (end === -1) {
        end = source.length;
      }
      push('comment', source.slice(index, end));
      index = end;
      continue;
    }

    if (char === '$') {
      let end = index + 1;
      while (end < source.length && /[\w:]/.test(source[end])) {
        end += 1;
      }
      if (end === index + 1) {
        plain += char;
        index += 1;
        continue;
      }
      push('variable', source.slice(index, end));
      index = end;
      continue;
    }

    if (/[A-Za-z_]/.test(char)) {
      let end = index + 1;
      while (end < source.length && /[A-Za-z0-9_-]/.test(source[end])) {
        end += 1;
      }
      const word = source.slice(index, end);
      const lower = word.toLowerCase();
      if (KEYWORDS.has(lower)) {
        push('keyword', word);
      } else if (CMDLETS.has(lower)) {
        push('cmdlet', word);
      } else {
        plain += word;
      }
      index = end;
      continue;
    }

    if (char === '-' && /[A-Za-z]/.test(next || '')) {
      let end = index + 2;
      while (end < source.length && /[A-Za-z0-9]/.test(source[end])) {
        end += 1;
      }
      push('parameter', source.slice(index, end));
      index = end;
      continue;
    }

    plain += char;
    index += 1;
  }

  flush();
  return tokens;
}
