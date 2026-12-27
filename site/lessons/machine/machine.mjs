// The machine that chapter 1's lessons share, so that the browser downloads it once. Its saved
// state has the network first-loopback up, with no fault: pc-a and pc-b on net1, as in every
// example of the chapter. The scenarios first-addresses, first-ping and first-link-down
// describe the same hosts and addresses. Every other network is built in the running machine.
// spike/v86/bench/coursesnap.mjs saves the state.
export const machine = {
  base: new URL('./', import.meta.url),
  // The emulator is the one that lesson 5.4 brings.
  engine: new URL('../5-4/', import.meta.url),
  // The size of lab.bin.gz, for the download's progress.
  bytes: 24885084,
  start: 'first-loopback',
};
export const EXAMPLE = ['first-loopback', 'the network of the example'];
export const EXAMPLE_CABLE_OUT = [...EXAMPLE, 'cable-out'];
