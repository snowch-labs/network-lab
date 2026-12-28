// The row of visitors: one mark for each visitor, in the row of the server that answered. A visitor who got an error
// has a mark of its own row, with a cross and the seconds that it waited. Colour is never the only sign.
const KEEP = 60;

export function mountStrip(element, servers) {
  const rows = element.querySelector('[data-strip-rows]'), now = element.querySelector('[data-strip-now]');
  rows.innerHTML = [...servers, 'error'].map(name =>
    `<div class="strip-row${name === 'error' ? ' is-error' : ''}"><span class="strip-name">${name}</span><span class="strip-track"></span></div>`).join('');
  const tracks = Object.fromEntries([...servers, 'error'].map((name, i) => [name, rows.children[i].lastChild]));
  let count = 0;
  const seconds = ms => (ms / 1000).toFixed(1) + ' s';
  function column(row, mark, label) {
    for (const [name, track] of Object.entries(tracks)) {
      const cell = document.createElement('span');
      cell.className = 'strip-cell' + (label ? ' is-wide' : '') + (name === row ? ' is-on' : '');
      cell.textContent = name === row ? mark + (label ? ' ' + label : '') : '';
      track.append(cell);
      if (track.children.length > KEEP) track.firstChild.remove();
    }
  }
  return {
    add({code, server, ms}) {
      const good = code === '200' && tracks[server];
      if (good) column(server, '✓', '');
      else column('error', '✕', seconds(ms));
      count++;
      now.textContent = good ? `Newest visitor: a page from ${server}, after ${seconds(ms)}`
        : code === '000' ? 'Newest visitor: no answer from the balancer' : `Newest visitor: error ${code}, after ${seconds(ms)}`;
    },
    // A line down through the rows, where something was changed.
    note(text) {
      if (!count) return;
      for (const track of Object.values(tracks)) {
        const cell = document.createElement('span');
        cell.className = 'strip-line';
        track.append(cell);
      }
      now.textContent = text;
    },
    clear(text) {
      for (const track of Object.values(tracks)) track.replaceChildren();
      count = 0;
      now.textContent = text;
    },
  };
}
