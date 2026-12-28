// The editor for a configuration file: the shared editor that C Foundry uses (editor.mjs, unchanged), without its keys
// for C, and with the program's own test and reload.
import { attachEditor } from './editor.mjs';

const PATH = '/etc/haproxy/haproxy.cfg';
export const TEST = `haproxy -c -f ${PATH}`;
export const RELOAD = `haproxy -D -f ${PATH} -p /run/haproxy.pid -sf $(cat /run/haproxy.pid)`;

const encode = text => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

export function mountConfig(element, {original, run, reloaded, timing}) {
  const field = element.querySelector('textarea'), output = element.querySelector('[data-file-output]');
  const buttons = Object.fromEntries(['reload', 'test', 'original'].map(name => [name, element.querySelector(`[data-${name}]`)]));
  field.value = original;
  const {setText} = attachEditor(field);
  for (const key of element.querySelectorAll('.edit-key'))
    if (/brace|parenthesis|Semicolon|bracket/i.test(key.title) || key.textContent === 'More') key.hidden = true;
  let busy = false;

  function say(command, text, lineNumber) {
    output.hidden = false;
    output.textContent = '';
    const shown = document.createElement('span');
    shown.className = 'term-cmd';
    shown.textContent = `lb# ${command}\n`;
    output.append(shown, text);
    if (!lineNumber) return;
    const go = document.createElement('button');
    go.type = 'button';
    go.textContent = `Go to line ${lineNumber}`;
    go.addEventListener('click', () => {
      const lines = field.value.split('\n'), start = lines.slice(0, lineNumber - 1).join('\n').length + (lineNumber > 1 ? 1 : 0);
      field.focus();
      field.setSelectionRange(start, start + (lines[lineNumber - 1] ?? '').length);
      field.scrollTop = Math.max(0, (lineNumber - 4) * parseFloat(getComputedStyle(field).lineHeight));
    });
    output.append('\n', go);
  }

  // Writes the file, and tests it. HAProxy's own words are shown, without the time and process number.
  async function test() {
    const text = field.value.replace(/\r/g, '').replace(/\s*$/, '\n'), parts = encode(text).match(/.{1,900}/g);
    await run(parts.map((part, i) => `echo ${part} ${i ? '>>' : '>'} /tmp/new.b64`).join('\n'), {guest: true});
    await run(`base64 -d < /tmp/new.b64 | on lb 'cat > ${PATH}'`, {guest: true});
    const result = await run(TEST);
    const words = result.text.replace(/^\[NOTICE\].*\n?/gm, '').replace(/^\[(\w+)\]\s+\(\d+\) : /gm, '$1: ').trim();
    return {good: result.code === 0, words, line: +(/\[[^\]]*haproxy\.cfg:(\d+)\]/.exec(words)?.[1] ?? 0)};
  }
  async function act(name) {
    if (busy) return;
    busy = true;
    for (const button of Object.values(buttons)) button.disabled = true;
    const from = performance.now();
    say(TEST, 'Testing…');
    try {
      const {good, words, line} = await test();
      timing('Test the file', performance.now() - from);
      if (!good) say(TEST, words + (name === 'reload' ? '\n\nNot reloaded: the balancer goes on with the file it had.' : ''), line);
      else if (name === 'test') say(TEST, words || 'Configuration file is valid');
      else {
        say(RELOAD, 'Reloading…');
        const result = await run(RELOAD);
        timing('Reload, with the test', performance.now() - from);
        say(RELOAD, result.code === 0 ? 'Reloaded. The balancer uses the new file.' : result.text.trim() || 'The reload failed.');
        reloaded();
      }
    } catch (error) {
      say(TEST, 'The command did not end. Choose Reset, below, and try again.');
    }
    busy = false;
    for (const button of Object.values(buttons)) button.disabled = false;
  }
  buttons.reload.addEventListener('click', () => act('reload'));
  buttons.test.addEventListener('click', () => act('test'));
  buttons.original.addEventListener('click', () => setText(original));
  return {
    get text() { return field.value; },
    reset() { setText(original); output.hidden = true; },
  };
}
