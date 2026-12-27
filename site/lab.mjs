// The routers or hosts of a lesson: one v86 machine in this tab, restored from a saved
// state (lab.bin.gz), and a terminal with one tab for each router or host.
//
// The page talks to the guest's shell over the serial line. Each command is
// framed by \x1eS<id> and \x1eE<id> <status> markers, so the page knows where its
// output starts and ends. In the guest, `on HOST CMD` runs a command in a router's
// network namespace, `lab-up NAME [FAULT]` builds a network and prints LAB-UP, and
// `lab-check CHECK...` prints LAB-CHECK name=pass|fail for each check.
//
// The lesson page loads libv86.js before this module, which defines V86.
//
// The guest has no `man`. A `man PAGE` typed in a terminal never reaches it: the page
// opens the manual in the Manuals reader (manuals.mjs) and says so in the terminal.
import { manCommand, manReply } from './manuals.mjs';

const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Everything one lesson needs from its machine. base is the folder of the saved state, and
// engine the folder of the emulator's files. status(text, part) shows the machine's state:
// part is the share downloaded, or null. start is the network that is up in the saved
// state, and noun what the learner calls the machines in it.
export function createLab({base, engine = base, bytes, status, start, noun = 'routers'}) {
  let emulator = null, serial = '', booted = false, busy = Promise.resolve(), turn = Promise.resolve(), current = start, seq = 0;
  const listeners = new Set(), waiting = new Set();
  const url = (name, folder = engine) => new URL(name, folder).href;

  async function fetchBytes(name, onBytes, folder) {
    const response = await fetch(url(name, folder));
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    const reader = response.body.getReader(), parts = [];
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      parts.push(value);
      onBytes(value.length);
    }
    return new Blob(parts);
  }

  async function boot() {
    try {
      let got = 0;
      const tick = count => {
        got += count;
        status(`Downloading the ${noun}… ${(got / 1048576).toFixed(0)} of ${(bytes / 1048576).toFixed(0)} MB`, Math.min(1, got / bytes));
      };
      status(`Downloading the ${noun}…`, 0);
      const [bios, vga, snap] = await Promise.all([fetchBytes('seabios.bin', () => {}), fetchBytes('vgabios.bin', () => {}), fetchBytes('lab.bin.gz', tick, base)]);
      status(`Starting the ${noun}…`, 1);
      const state = await new Response(snap.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      emulator = new globalThis.V86({wasm_path: url('v86.wasm'), memory_size: 128 << 20, vga_memory_size: 2 << 20, autostart: true,
        disable_keyboard: true, disable_mouse: true, bios: {buffer: await bios.arrayBuffer()}, vga_bios: {buffer: await vga.arrayBuffer()},
        initial_state: {buffer: state}});
      emulator.add_listener('serial0-output-byte', byte => {
        const c = String.fromCharCode(byte);
        if (c !== '\r') {
          serial += c;
          for (const listener of listeners) listener();
        }
      });
      emulator.add_listener('emulator-ready', async () => {
        await shell('true');
        booted = true;
        status(`The ${noun} are running.`, null);
        for (const resolve of waiting) resolve();
        waiting.clear();
      });
    } catch (error) {
      status(`Could not start the ${noun}: ` + error.message + '. Reload the page to try again.', null);
    }
  }

  // Wait until text matching re appears in the serial output after position from.
  function waitFor(re, from, ms = 120000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { listeners.delete(look); reject(new Error('timeout')); }, ms);
      const look = () => {
        const match = serial.slice(from).match(re);
        if (match) { clearTimeout(timer); listeners.delete(look); resolve(match); }
      };
      listeners.add(look);
      look();
    });
  }

  const clean = text => text.replace(/lab:~# /g, '');
  // Run a shell line in the guest: {text, code}. onText gets the output so far.
  function shell(line, onText) {
    const job = busy.then(async () => {
      const id = ++seq, from = serial.length;
      emulator.serial0_send(`printf '\\036S%s\\n' ${id}; ${line}; printf '\\036E%s %s\\n' ${id} $?\n`);
      const start = await waitFor(new RegExp(`\\x1eS${id}\\n`), from, 600000);
      const at = from + start.index + start[0].length;
      const live = onText ? () => {
        const text = serial.slice(at), end = text.indexOf('\x1eE' + id + ' ');
        onText(clean(end < 0 ? text : text.slice(0, end)));
      } : null;
      if (live) listeners.add(live);
      try {
        const end = await waitFor(new RegExp(`\\x1eE${id} (\\d+)\\n`), at, 600000);
        return {text: clean(serial.slice(at, at + end.index)), code: +end[1]};
      } finally {
        if (live) listeners.delete(live);
      }
    });
    busy = job.catch(() => {});
    return job;
  }

  const encode = text => btoa(unescape(encodeURIComponent(text)));
  // A learner's command on one host, with a time limit so that a ping without -c still ends.
  const onHost = (host, command) => `timeout -s INT 60 on ${host} "$(echo ${encode(command)} | base64 -d)"`;
  function stop() {
    if (!emulator) return;
    emulator.serial0_send('\x03');
    setTimeout(() => emulator.serial0_send(`printf '\\036E%s 130\\n' ${seq}\n`), 300);
  }

  // A network with a fault is another network than the same one without it.
  const key = ([name, , fault = '']) => fault ? `${name} ${fault}` : name;
  // Build a network ([name, label, fault]) unless it is the one that runs. One at a time, so
  // that a network asked for while another is being built is not taken for the one that runs.
  function useNetwork(network) {
    const job = turn.then(() => build(network));
    turn = job.catch(() => {});
    return job;
  }
  async function build(network) {
    const [name, label, fault = ''] = network;
    if (current === key(network)) return true;
    status(`Building ${label}…`, null);
    // The network is up without its fault, as in the saved state: add the fault to it.
    const result = await shell(fault && current === name
      ? `sh /root/scn/${name}/faults/${fault}.apply.sh >/dev/null && echo LAB-UP ${name} ${fault}`
      : `lab-up ${name}${fault ? ' ' + fault : ''}`);
    if (!/LAB-UP /.test(result.text)) {
      current = null;
      status('The network could not be built. Choose Reset network to try again.', null);
      return false;
    }
    current = key(network);
    status(`The ${noun} are running: ${label}.`, null);
    return true;
  }

  return {
    boot, shell, onHost, stop, useNetwork,
    get booted() { return booted; },
    ready: () => booted ? Promise.resolve() : new Promise(resolve => waiting.add(resolve)),
    isUp: network => current === key(network),
    forget() { current = null; },
  };
}

// A terminal with one tab for each host. The tabs are buttons; the pressed one is the
// host that runs the commands, and the prompt names it. chips are commands to tap.
export function mountTerminal(element, {lab, hosts, network, chips, label, noun = 'router'}) {
  let host = hosts[0], log = '', running = false;
  const id = element.id || (element.id = 'terminal-' + Math.random().toString(36).slice(2, 8));
  element.innerHTML = `<div class="term-tabs" role="group" aria-label="Run commands on">${hosts.map(name =>
    `<button type="button" aria-pressed="${name === host}" data-host="${name}">${name}</button>`).join('')}</div>
<pre class="term-out" tabindex="0" aria-label="${esc(label)}"><span class="term-muted">Commands run on the chosen ${noun}.</span></pre>
<form class="term-form"><label class="term-prompt" for="${id}-input"><span>${host}</span>#<span class="visually-hidden"> command</span></label><input class="term-input" id="${id}-input" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Type a command"><button type="submit" data-term-run>Run</button><button type="button" data-term-stop hidden>Stop</button></form>
<div class="term-chips" role="group" aria-label="Commands to run">${chips.map(chip => `<button type="button">${esc(chip)}</button>`).join('')}</div>`;
  const out = element.querySelector('.term-out'), input = element.querySelector('input'), form = element.querySelector('form');
  const runButton = form.querySelector('[data-term-run]'), stopButton = form.querySelector('[data-term-stop]'), prompt = form.querySelector('.term-prompt span');
  const paint = live => {
    out.innerHTML = log + (live == null ? '' : esc(live));
    out.scrollTop = out.scrollHeight;
  };
  for (const tab of element.querySelectorAll('.term-tabs button')) tab.addEventListener('click', () => {
    host = tab.dataset.host;
    for (const other of element.querySelectorAll('.term-tabs button')) other.setAttribute('aria-pressed', String(other === tab));
    prompt.textContent = host;
    input.focus();
  });
  for (const chip of element.querySelectorAll('.term-chips button')) chip.addEventListener('click', () => {
    input.value = chip.textContent;
    form.requestSubmit();
  });
  stopButton.addEventListener('click', () => lab.stop());
  const idle = () => { running = false; runButton.disabled = false; stopButton.hidden = true; };
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const command = input.value.trim();
    if (!command || running) return;
    const man = await manCommand(command).catch(() => ({kind: 'failed'}));
    if (man) {
      input.value = '';
      log += `<span class="term-cmd">${host}# ${esc(command)}</span>\n` + esc(man.kind === 'failed'
        ? 'The manual pages did not load. Open Manuals at the top of the page.' : manReply(man)) + '\n';
      paint();
      if (man.page) dispatchEvent(new CustomEvent('network-lab:open-manual', {detail: {page: man.page.id}}));
      return;
    }
    if (!lab.booted) {
      out.innerHTML = log + `<span class="term-muted">The ${noun}s are still starting. Try again in a moment.</span>`;
      return;
    }
    running = true; runButton.disabled = true; stopButton.hidden = false; input.value = '';
    if (!lab.isUp(network)) paint('Building the network…\n');
    if (!(await lab.useNetwork(network))) return idle();
    log += `<span class="term-cmd">${host}# ${esc(command)}</span>\n`;
    const result = await lab.shell(lab.onHost(host, command), text => paint(text));
    log += esc(result.text) + (result.code === 124 ? '(stopped after 60 seconds)\n' : '');
    if (log.length > 60000) log = log.slice(-40000);
    paint();
    idle();
  });
  return {
    clear(text) {
      log = '';
      out.innerHTML = `<span class="term-muted">${esc(text)}</span>`;
    },
  };
}
