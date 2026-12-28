// Stands between the course's lab.mjs, which is unchanged, and this page.
{
  // 1. The place that serves this trial page cannot serve a .gz file. So the saved state comes as JSON files, each one
  // a string in base64, and a request for lab.bin.gz or a BIOS file is answered from them.
  const plain = window.fetch.bind(window);
  const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const json = async name => {
    const response = await plain(name);
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    return response.json();
  };
  window.fetch = async (input, options) => {
    const name = String(input?.url ?? input).split('/').pop();
    if (name === 'seabios.bin' || name === 'vgabios.bin') return new Response(bytes((await json('bios.json'))[name]));
    if (name !== 'lab.bin.gz') return plain(input, options);
    const {parts} = await json('machine.json');
    let next = 0;
    return new Response(new ReadableStream({
      async pull(controller) {
        if (next === parts) return controller.close();
        controller.enqueue(bytes(await json(`lab-${next++}.json`)));
      },
    }));
  };

  // 2. The guest writes each visitor's result on the same serial line as the terminal, between \x1d and \x1f. They are
  // taken out here, so that the terminal never sees them, and sent to the page as events.
  const Emulator = window.V86;
  window.V86 = function (settings) {
    const emulator = new Emulator(settings), listen = emulator.add_listener.bind(emulator);
    window.trialEmulator = emulator;
    emulator.add_listener = (event, listener) => {
      if (event !== 'serial0-output-byte') return listen(event, listener);
      let frame = null;
      listen(event, byte => {
        if (byte === 0x1d) frame = '';
        else if (frame === null) listener(byte);
        else if (byte === 0x1f) {
          const [, code, server, ms] = frame.split(' ');
          frame = null;
          if (ms) dispatchEvent(new CustomEvent('visitor', {detail: {code, server, ms: +ms, at: performance.now()}}));
        // A frame that was cut off, by Ctrl+C for example: what follows is the terminal's.
        } else if (byte < 0x20 || frame.length > 40) { frame = null; listener(byte); } else frame += String.fromCharCode(byte);
      });
    };
    return emulator;
  };
}
