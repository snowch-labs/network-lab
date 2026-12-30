// Fields in which a learner changes a file of a host, such as a program in C (chapter 26). In the page:
//
//   <div class="lesson-code" data-file="/srv/order.c" data-host="pc">
//   <div class="bar"><label for="file-1">/srv/order.c on pc</label><button type="button" data-save>Save</button></div>
//   <div class="editor"><pre class="numbers" aria-hidden="true"></pre><textarea id="file-1" ...>THE FILE</textarea></div>
//   <p class="term-wait" role="status" data-said></p>
//   </div>
//
// data-then on the box is what stands after "Saved on pc." in place of "Now compile it.".
//
// The page has the text that the file has when the network is new, so nothing has to be read from the host first. Save
// writes the field into the file. When the learner changed the file in the terminal, the field takes that over as soon as
// they come back to it. What the learner wrote stays in the lesson's record in this browser (progress.mjs). Nothing here compiles the program: that is the learner's part.
// The most of a file that one command carries: a terminal takes no line of more than 4095 signs.
const PIECE = 1200;
const encode = bytes => btoa(String.fromCharCode(...bytes));
const decode = text => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g, '')), sign => sign.charCodeAt(0)));

// The fields of the page so far: each has a number of its own.
let count = 0;

function mountFile(box, {lab, network, record, save: keepRecord}) {
  const area = box.querySelector('textarea'), numbers = box.querySelector('.numbers'), button = box.querySelector('[data-save]'), said = box.querySelector('[data-said]');
  const {file, host} = box.dataset, id = `${host}:${file}`;
  // Where the pieces of this field come together: a file of its own, because two fields can be saved at the same time.
  const whole = `/tmp/file-field-${count++}`;
  // first is the file of a new network, and saved what the file on the host has. saving is true while Save works, done is
  // the end of the last Save, and held is true while Reset network builds the network again.
  const first = area.value;
  // locked: the learner has left the step of a project that the field stands in.
  let saved = first, saving = false, done = Promise.resolve(), held = false, locked = false;
  const lines = () => {
    const rows = area.value.split('\n').length - (area.value.endsWith('\n') ? 1 : 0);
    numbers.textContent = Array.from({length: rows}, (_, i) => i + 1).join('\n');
    area.rows = rows + (area.value.endsWith('\n') ? 1 : 0);
  };
  const put = text => { area.value = text; lines(); };
  const changed = () => area.value !== saved;
  function show(message) {
    if (saving && !message) return;
    // While another network is up, or none: this one is going to be built again, and has the first file then.
    if (!lab.isUp(network)) saved = first;
    button.disabled = saving || held;
    said.textContent = locked ? '' : message ?? (changed() ? 'Not saved yet.' : '');
  }
  async function save() {
    if (saving || held || locked) return;
    if (!lab.booted) return show(lab.notReady());
    saving = true;
    show('Saving…');
    const text = area.value.endsWith('\n') || !area.value ? area.value : area.value + '\n', bytes = new TextEncoder().encode(text);
    let ok = false;
    try {
      lab.interrupt();
      ok = await lab.useNetwork(network);
      // The pieces come together outside the host, and the whole file goes there in one command. So nothing that runs in
      // between, such as the compiler, finds half of it.
      for (let at = 0; ok && (at === 0 || at < bytes.length); at += PIECE) {
        ok = (await lab.shell(`echo ${encode(bytes.subarray(at, at + PIECE))} | base64 -d ${at ? '>>' : '>'} ${whole}`)).code === 0;
      }
      ok = ok && (await lab.shell(`${lab.onHost(host, `cat > ${file}`)} < ${whole}`)).code === 0;
    } catch { ok = false; }   // the machine did not answer
    saving = false;
    if (!ok) return show('The file could not be saved. Your text is still here. Choose Save again, or reload the page.');
    saved = text;
    if (area.value + '\n' === text) put(text);
    keep();
    show(changed() ? undefined : `Saved on ${host}. ${box.dataset.then ?? 'Now compile it.'}`);
  }
  // What the learner did to the file in the terminal.
  async function look() {
    if (saving || changed() || !lab.booted || !lab.isUp(network)) return;
    const {text: printed, code} = await lab.shell(lab.onHost(host, `base64 ${file}`));
    if (code !== 0 || saving || changed()) return;
    // In base64, because the line from the guest carries single bytes, and a letter can have more than one.
    const text = decode(printed);
    if (text === area.value) return;
    saved = text;
    put(text);
    keep();
    show('');
  }
  area.addEventListener('input', () => { lines(); show(); keep(); });
  area.addEventListener('focus', look);
  button.addEventListener('click', () => { if (!saving) done = save(); });
  // The learner's text stays in this browser, as the guess does.
  function keep() {
    record.files = {...record.files, [id]: area.value === first ? undefined : area.value};
    keepRecord();
  }
  if (typeof record.files?.[id] === 'string') area.value = record.files[id];
  lines();
  return {
    lock(on) {
      box.hidden = on === null;
      area.readOnly = button.hidden = locked = Boolean(on);
    },
    name: `the file ${file}`, changed, show, touched: () => area.value !== first,
    hold() { held = true; show(); return done; },
    release(built) {
      held = false;
      if (built) { saved = first; put(first); keep(); }
      show(built ? '' : undefined);
    },
  };
}

// All the fields of the page, or of root, such as one step of a project: {unsaved(): the name of a file whose field was changed and not saved, or null;
// touched(): whether a field has another text than at first; show(): something about the machine changed; hold(): the network
// is going to be built again, so no Save begins, and the promise waits for one that runs; release(built): it is there, or not;
// lock(on): true when the learner has left the step, so that a field can only be read, null when they have not come to it, so that it
// is out of sight, and false in the step that they are at}.
export function mountFiles({root = document, ...given}) {
  const fields = [...root.querySelectorAll('[data-file]')].map(box => mountFile(box, given));
  return {
    lock(on) { for (const field of fields) field.lock(on); },
    show() { for (const field of fields) field.show(); },
    touched: () => fields.some(field => field.touched()),
    unsaved: () => fields.find(field => field.changed())?.name ?? null,
    hold: () => Promise.all(fields.map(field => field.hold())),
    release(built) { for (const field of fields) field.release(built); },
  };
}
