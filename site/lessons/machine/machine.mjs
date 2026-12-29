// The machine that every lesson shares, so that the browser downloads it once: the v86
// emulator, its BIOS files and the saved state, all in this folder. The saved state has the
// network first-loopback up, with no fault: pc-a and pc-b on net1, as in every example of
// chapter 1, and of 2.1 to 2.4; 3.1 and 3.3 add a fault to it. The scenarios first-addresses, first-ping and first-link-down describe the same
// hosts and addresses. Every other network is built in the running machine.
// spike/v86/bench/coursesnap.mjs saves the state.
export const machine = {
  base: new URL('./', import.meta.url),
  // The size of lab.bin.gz, for the download's progress.
  bytes: 25247813,
  start: 'first-loopback',
};
export const EXAMPLE = ['first-loopback', 'the network of the example'];
export const EXAMPLE_CABLE_OUT = [...EXAMPLE, 'cable-out'];
// In 2.2, 2.3 and 2.4 pc-a pings pc-b every few seconds, and each time forgets its hardware address first.
export const EXAMPLE_PINGS = [...EXAMPLE, 'pc-a-pings'];
