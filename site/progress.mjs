// The learner's progress, kept in this browser only. Each lesson has one record
// under network-lab:lesson:<id>: {done, step, guess, ran}. A lesson is done when
// its fix step passes. A project's record is {done, stage, tries}: how many of its steps
// have passed, and the wrong Checks of the step that the learner is at (project.mjs). A practice page's record is {done, found, total}: the names of the
// faults that the learner has found, and how many there are (practice.mjs). The home page, the chapter page and the lesson read the
// same records.
export const PREFIX = 'network-lab:lesson:';

// Whether a localStorage entry is the learner's work in this course (for Settings).
export const isWork = key => key.startsWith(PREFIX);

// Reading localStorage itself can throw when the browser blocks storage.
function storage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function read(id) {
  try {
    const record = JSON.parse(storage()?.getItem(PREFIX + id));
    return record && typeof record === 'object' ? record : null;
  } catch {
    return null;
  }
}

// False when the browser keeps nothing.
export function write(id, record) {
  try {
    storage().setItem(PREFIX + id, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function clear(id) {
  try { storage()?.removeItem(PREFIX + id); } catch { /* Nothing was kept. */ }
}

export const isDone = id => read(id)?.done === true;
