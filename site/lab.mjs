// The routers or hosts of a lesson: one v86 machine in this tab, restored from a saved
// state (lab.bin.gz), and a terminal with one tab for each router or host.
//
// The page talks to the guest's shell over the serial line. Each command is
// framed by \x1eS<id> and \x1eE<id> <status> markers, so the page knows where its
// output starts and ends. In the guest, `on HOST CMD` runs a command in a router's
// network namespace, `lab-up NAME [FAULT]` builds a network and prints LAB-UP, and
// `lab-check CHECK...` prints LAB-CHECK name=pass|fail for each check.
//
// The page counts on one network in the machine, the one that is up in the saved state. Each other network that it
// names is a small file of the site, networks/NAME.tar.gz (networks.mjs in the repository makes them).
// The page loads it beside the machine, and unpacks it in the guest's /root/scn before lab-up needs it.
//
// The lesson page loads libv86.js before this module, which defines V86.
//
// The guest has no `man`. A `man PAGE` typed in a terminal never reaches it: the page
// opens the manual in the Manuals reader (manuals.mjs) and says so in the terminal.
import { manCommand, manReply } from './manuals.mjs';

// How long a learner's command may run, in ms, when something else waits for the machine.
const PATIENCE = 5000;

const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Everything one lesson needs from its machine. base is the folder of the saved state, and
// engine the folder of the emulator's files. status(text, part) shows the machine's state:
// part is the share downloaded, or null. start is the network that is up in the saved
// state, and noun what the learner calls the machines in it. tools (optional) puts more programs into the machine before
// the page builds its first network: programs.mjs.
export function createLab({base, engine = base, bytes, status, start, noun = 'routers', tools}) {
  let emulator = null, serial = '', booted = false, failed = false, active = 0, busy = Promise.resolve(), turn = Promise.resolve(), current = start, seq = 0;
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

  // Tell everything that waits for the machine whether it runs.
  function settle(running) {
    for (const resolve of waiting) resolve(running);
    waiting.clear();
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
        settle(true);
      });
    } catch (error) {
      failed = true;
      settle(false);
      status(`Could not start the ${noun}: ` + error.message + '. Reload the page to try again.', null);
    }
  }

  // The networks that the page is going to use, the file of each in base64, and which of them the guest has:
  // {name: a promise}. The guest has the network of the saved state from the start.
  const expected = new Set(), files = new Map(), placed = new Map([[start, Promise.resolve(true)]]);
  // Keeps the promise that make gives for a name, unless it fails: then the next call tries again.
  function once(map, name, make) {
    if (!map.has(name)) {
      const made = make(name);
      map.set(name, made);
      made.then(done => done || map.delete(name), () => map.delete(name));
    }
    return map.get(name);
  }
  const load = name => once(files, name, async () => {
    // no-cache: ask the site whether the file changed, so that an earlier one never meets a newer page. A request that
    // is never answered ends, because every later network and Check waits behind it.
    const response = await fetch(new URL(`networks/${name}.tar.gz`, import.meta.url), {cache: 'no-cache', signal: AbortSignal.timeout(30000)});
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    const file = await response.blob();
    // This throws when the file is damaged, or is another page, such as the sign-in page of a network.
    await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const bytes = new Uint8Array(await file.arrayBuffer());
    // In lines, because a terminal takes no line of more than 4095 signs. The last sign is Ctrl+D, the end of the file.
    return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join('')).replace(/.{1,1000}/g, '$&\n') + '\x04';
  });
  // Puts a network into the guest: false when that did not work. The file follows once the command reads it.
  const place = name => once(placed, name, async () => {
    try {
      const file = await load(name);
      return (await shell('base64 -d | tar xz -C /root/scn', null, () => emulator.serial0_send(file))).code === 0;
    } catch {
      return false;
    }
  });
  // The programs that a page adds to the machine: once, and nothing on a page that has none.
  const equip = () => !tools ? true : once(placed, 'the programs of the page', () => {
    status(`Loading ${tools.name}…`, null);
    return tools.put({shell, write: (part, at) => emulator.write_memory(part, at), send: text => emulator.serial0_send(text)});
  });
  // Loads the files of these networks while the machine loads. Each is put into the guest once the first network is up.
  function expect(networks) {
    for (const [name] of networks) {
      expected.add(name);
      if (!placed.has(name)) load(name).catch(() => {});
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

  // Without the shell's prompt, and without the codes that colour text or move a cursor. A code
  // that has only half arrived, at the end, is left out too: the next call sees it whole.
  const clean = text => text.replace(/lab:~# /g, '').replace(/\x1b(?:\[[0-?]*[ -\/]*(?:[@-~]|$)|[ -\/]*(?:[0-Z\\-~]|$))/g, '');
  // Run a shell line in the guest: {text, code}. onText gets the output so far.
  // started is called with the line's number when the guest begins it.
  function shell(line, onText, started) {
    const job = busy.then(async () => {
      const id = ++seq, from = serial.length;
      emulator.serial0_send(`printf '\\036S%s\\n' ${id}; ${line}; printf '\\036E%s %s\\n' ${id} $?\n`);
      const start = await waitFor(new RegExp(`\\x1eS${id}\\n`), from, 600000);
      const at = from + start.index + start[0].length;
      const live = onText ? () => {
        const text = serial.slice(at), end = text.indexOf('\x1eE' + id + ' ');
        onText(clean(end < 0 ? text : text.slice(0, end)));
      } : null;
      active = id;
      started?.(id);
      if (live) listeners.add(live);
      try {
        const end = await waitFor(new RegExp(`\\x1eE${id} (\\d+)\\n`), at, 600000);
        return {text: clean(serial.slice(at, at + end.index)), code: +end[1]};
      } finally {
        active = 0;
        if (live) listeners.delete(live);
      }
    });
    busy = job.catch(() => {});
    return job;
  }

  const encode = text => btoa(unescape(encodeURIComponent(text)));
  // A learner's command on one host, with a time limit so that a ping without -c still ends.
  const onHost = (host, command) => `timeout -s INT 60 on ${host} "$(echo ${encode(command)} | base64 -d)"`;
  // The learner's commands that wait or run: {id, began, hurried}. id is 0 until the command runs.
  const jobs = new Set();
  // Ends the learner's command that runs. It never touches a check or the building of a network.
  // Ctrl+C also drops the end marker of the line, so that marker is sent again.
  function stop() {
    const id = active;
    if (!id || ![...jobs].some(job => job.id === id)) return;
    emulator.serial0_send('\x03');
    setTimeout(() => { if (active === id) emulator.serial0_send(`printf '\\036E%s 130\\n' ${id}\n`); }, 300);
  }
  // Runs a command that the learner typed on a host of a network, which is built first unless it
  // is up. The command counts as waiting from the start, so that interrupt() also reaches one
  // whose network is still being built. started() is called when the guest begins the command.
  // null when the network could not be built.
  async function typed(network, host, command, onText, started = () => {}) {
    const job = {id: 0, began: 0, hurried: false, timer: 0};
    jobs.add(job);
    try {
      if (!(await useNetwork(network))) return null;
      return await shell(onHost(host, command), onText, id => {
        job.id = id;
        job.began = Date.now();
        if (job.hurried) endSoon(job);
        started();
      });
    } finally {
      clearTimeout(job.timer);
      jobs.delete(job);
    }
  }
  function endSoon(job) {
    job.timer = setTimeout(() => { if (active === job.id) stop(); }, Math.max(0, job.began + PATIENCE - Date.now()));
  }
  // The machine runs one command at a time, so something else that has to run, such as a check,
  // waits for the learner's command. A command that was just typed, often the fix itself, runs to
  // its end; one that has run for PATIENCE, such as a ping without -c, is ended.
  function interrupt() {
    for (const job of jobs) {
      if (job.hurried) continue;
      job.hurried = true;
      if (job.id) endSoon(job);
    }
  }

  // A network with a fault is another network than the same one without it.
  const key = ([name, , fault = '']) => fault ? `${name} ${fault}` : name;
  // fault may name several, in the order in which lab-up applies them (a project's step).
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
    if (!(await equip())) {
      const what = tools.name[0].toUpperCase() + tools.name.slice(1);
      status(`${what} did not load. Check your connection, then try again, or reload the page.`, null);
      return false;
    }
    status(`Building ${label}…`, null);
    if (!(await place(name))) {
      status('The network did not load. Check your connection, then try again, or reload the page.', null);
      return false;
    }
    // The network is up without its fault, as in the saved state: add the fault to it.
    const result = await shell(fault && current === name && !fault.includes(' ')
      ? `sh /root/scn/${name}/faults/${fault}.apply.sh >/dev/null && echo LAB-UP ${name} ${fault}`
      : `lab-up ${name}${fault ? ' ' + fault : ''}`);
    if (!/LAB-UP /.test(result.text)) {
      current = null;
      status('The network could not be built. Choose Reset network to try again.', null);
      return false;
    }
    current = key(network);
    status(`The ${noun} are running: ${label}.`, null);
    for (const other of expected) place(other);
    return true;
  }

  // Goes on from one network to the next one of a project: only fault is applied, and everything
  // that the learner did stays. Without a fault nothing changes. When the first is not the one that runs, the next is built.
  function goOn(from, to, fault) {
    status(`Preparing ${to[1]}…`, null);
    const job = turn.then(async () => {
      if (current !== key(from)) return build(to);
      const result = await shell(fault ? `sh /root/scn/${from[0]}/faults/${fault}.apply.sh >/dev/null && echo LAB-UP` : 'echo LAB-UP');
      if (!/LAB-UP/.test(result.text)) {
        current = null;
        return build(to);
      }
      current = key(to);
      status(`The ${noun} are running: ${to[1]}.`, null);
      return true;
    });
    turn = job.catch(() => {});
    return job;
  }

  return {
    boot, expect, place, shell, onHost, typed, interrupt, stop, useNetwork, goOn,
    get booted() { return booted; },
    get failed() { return failed; },
    // True when the machine runs, false when it could not start.
    ready: () => booted || failed ? Promise.resolve(booted) : new Promise(resolve => waiting.add(resolve)),
    // What to say to a learner who asks for something before the machine runs.
    notReady: () => failed ? `The ${noun} did not start. Reload the page to try again.` : `The ${noun} are still starting. Try again in a moment.`,
    isUp: network => current === key(network),
    forget() { current = null; },
  };
}

// A terminal with one tab for each host. The tabs are buttons; the pressed one is the
// host that runs the commands, and the prompt names it. chips are commands to tap.
export function mountTerminal(element, {lab, hosts, network, chips, label}) {
  // Each host has its own output, as in a window of its own. log is what stays; live is the text
  // of the command that runs, and cut how much of it a learner cleared away; note stands in an
  // empty terminal. busy is the host whose command runs, or waits for its network.
  let host = hosts[0], busy = null;
  const usual = name => `What you run on ${name} shows here.`;
  const screens = Object.fromEntries(hosts.map(name => [name, {log: '', live: null, cut: 0, note: usual(name)}]));
  const id = element.id || (element.id = 'terminal-' + Math.random().toString(36).slice(2, 8));
  element.innerHTML = `<div class="term-tabs" role="group" aria-label="Run commands on">${hosts.map(name =>
    `<button type="button" aria-pressed="${name === host}" data-host="${name}">${name}<span class="visually-hidden"></span></button>`).join('')}</div>
<pre class="term-out" tabindex="0"></pre>
<form class="term-form"><label class="term-prompt" for="${id}-input"><span>${host}</span>#<span class="visually-hidden"> command</span></label><input class="term-input" id="${id}-input" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Type a command"><button type="submit" data-term-run>Run</button><button type="button" data-term-stop hidden>Stop</button></form>
<p class="term-wait" role="status"></p>
<div class="term-foot"><div class="term-chips" role="group" aria-label="Commands to run">${chips.map(chip => `<button type="button">${esc(chip)}</button>`).join('')}</div><button type="button" class="term-clear" aria-label="Clear the terminal">Clear</button></div>`;
  const out = element.querySelector('.term-out'), input = element.querySelector('input'), form = element.querySelector('form');
  const runButton = form.querySelector('[data-term-run]'), stopButton = form.querySelector('[data-term-stop]'), prompt = form.querySelector('.term-prompt span');
  const tabs = [...element.querySelectorAll('.term-tabs button')], wait = element.querySelector('.term-wait');
  // One command runs at a time. A command given meanwhile stays in the input, and the page says why.
  const refuse = () => { wait.textContent = `${busy} is still busy. Run this when it has finished.`; };
  // Shows the chosen host's output, and which host is busy: a mark on its tab, and its name on Stop
  // when another tab is chosen.
  const show = () => {
    const {log, live, cut, note} = screens[host];
    out.innerHTML = log + (live == null ? '' : esc(live.slice(cut))) || `<span class="term-muted">${esc(note)}</span>`;
    out.scrollTop = out.scrollHeight;
  };
  const showBusy = () => {
    for (const tab of tabs) {
      const on = tab.dataset.host === busy;
      tab.classList.toggle('is-busy', on);
      tab.querySelector('.visually-hidden').textContent = on ? ', a command runs' : '';
    }
    stopButton.textContent = busy && busy !== host ? `Stop ${busy}` : 'Stop';
    runButton.disabled = Boolean(busy);
  };
  const choose = name => {
    host = name;
    wait.textContent = '';
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.host === host));
    prompt.textContent = host;
    out.setAttribute('aria-label', `${label}: ${host}`);
    show();
    showBusy();
  };
  const add = (name, html) => { screens[name].log += html; };
  const paint = (name, text) => {
    screens[name].live = text ?? null;
    if (name === host) show();
  };
  // Empties the chosen host's output, as `clear` and Ctrl+L do in any terminal. A command that runs goes on.
  const clear = () => {
    wait.textContent = '';
    const screen = screens[host];
    screen.log = '';
    screen.note = usual(host);
    screen.cut = screen.live?.length ?? 0;
    show();
  };
  // The message is about the command in the input, so it goes when that is changed.
  input.addEventListener('input', () => { wait.textContent = ''; });
  // The focus moves to the emptied terminal: on the input, it would open a phone's keyboard.
  element.querySelector('.term-clear').addEventListener('click', () => { clear(); out.focus(); });
  input.addEventListener('keydown', event => {
    // While a command runs, Run is off and Enter does not send the form; clear works all the same.
    if (event.key === 'Enter' && busy && input.value.trim()) {
      event.preventDefault();
      if (input.value.trim() !== 'clear') return refuse();
      input.value = '';
      return clear();
    }
    if (event.key.toLowerCase() !== 'l' || !event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    clear();
  });
  // With a mouse, a chosen host is ready to type on. On a touch screen the focus would open the
  // keyboard over the output, and a tab is also chosen only to read. A tab chosen by key (a click
  // without detail) keeps the focus.
  for (const tab of tabs) tab.addEventListener('click', event => {
    choose(tab.dataset.host);
    if (event.detail && matchMedia('(pointer: fine)').matches) input.focus();
  });
  for (const chip of element.querySelectorAll('.term-chips button')) chip.addEventListener('click', () => {
    input.value = chip.textContent;
    form.requestSubmit();
  });
  stopButton.addEventListener('click', () => lab.stop());
  const idle = () => { busy = null; wait.textContent = ''; stopButton.hidden = true; showBusy(); };
  form.addEventListener('submit', async event => {
    event.preventDefault();
    // The host is the one whose tab is chosen now, also when a network has to be built first.
    const command = input.value.trim(), on = host;
    if (!command) return;
    if (busy && command !== 'clear') return refuse();
    if (command === 'clear') {
      input.value = '';
      return clear();
    }
    const man = await manCommand(command).catch(() => ({kind: 'failed'}));
    if (man) {
      input.value = '';
      add(on, `<span class="term-cmd">${on}# ${esc(command)}</span>\n` + esc(man.kind === 'failed'
        ? 'The manual pages did not load. Open Manuals at the top of the page.' : manReply(man)) + '\n');
      paint(on);
      if (man.page) dispatchEvent(new CustomEvent('network-lab:open-manual', {detail: {page: man.page.id}}));
      return;
    }
    if (!lab.booted) {
      out.innerHTML = screens[on].log + `<span class="term-muted">${lab.notReady()}</span>`;
      return;
    }
    busy = on; input.value = '';
    showBusy();
    const screen = screens[on];
    lab.interrupt();
    if (!lab.isUp(network)) paint(on, 'Building the network…\n');
    // The command's line and Stop show once the command itself runs: not while a network is built
    // or a check runs before it.
    const result = await lab.typed(network, on, command, text => paint(on, text), () => {
      add(on, `<span class="term-cmd">${on}# ${esc(command)}</span>\n`);
      stopButton.hidden = false;
      screen.cut = 0;
      // The network runs now, so a tab that still says that it could not be built is out of date.
      for (const other of Object.values(screens)) other.live = null;
      screen.live = '';
      show();
    });
    if (!result) {
      screen.cut = 0;
      paint(on, 'The network could not be built. Run the command again to try once more.\n');
      return idle();
    }
    add(on, esc(result.text.slice(screen.cut)) + (result.code === 124 ? '(stopped after 60 seconds)\n' : ''));
    screen.cut = 0;
    if (screen.log.length > 60000) screen.log = screen.log.slice(-40000);
    paint(on);
    idle();
  });
  choose(host);
  return {
    // Empties every host's output and says why.
    clear(text) {
      for (const screen of Object.values(screens)) Object.assign(screen, {log: '', live: null, cut: 0, note: text});
      show();
    },
  };
}
