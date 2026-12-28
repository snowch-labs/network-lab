// Lesson 2.2, Frames carry hardware addresses. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { EXAMPLE_PINGS, machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'ethernet-arp-2',
  name: 'Lesson 2.2',
  machine,
  right: 'C',
  example: {
    network: EXAMPLE_PINGS, hosts: ['pc-a', 'pc-b'], host: 'pc-a', command: 'tcpdump -e -n -c 2 icmp',
    ran: / > [0-9a-f:]{17}, ethertype IPv4 [^\n]*: 10\.0\.1\.10 > 10\.0\.1\.20: ICMP echo request/,
    chips: ['ip link', 'tcpdump -n -c 2 icmp', 'tcpdump -e -n -c 2 icmp', 'man tcpdump'],
  },
  fix: {
    network: ['frames-unknown-sender', 'the network to fix', 'scanner-hides'], hosts: ['laptop', 'printer', 'camera', 'scanner'],
    chips: ['tcpdump -e -n -c 2 icmp', 'ip link'],
    checks: ['scanner-eth0-off', 'laptop-eth0-on', 'printer-eth0-on', 'camera-eth0-on'],
    notYet: 'Not fixed yet: the host that sends the pings is not the only one that is off.',
    hint(ok) {
      if (!ok['laptop-eth0-on']) return '<p>The laptop\'s <code>eth0</code> is off now, and the laptop only gets the pings. Choose <strong>Reset network</strong>, and look for the host that sends them.</p>';
      if (ok['scanner-eth0-off']) return `<p>The pings have stopped. But a host that did not send them is off too. Turn its <code>eth0</code> on again:</p>${block('ip link set eth0 up')}`;
      if (!ok['printer-eth0-on'] || !ok['camera-eth0-on']) return `<p>A host that did not send the pings is off. Turn its <code>eth0</code> on again:</p>${block('ip link set eth0 up')}<p>Then compare the hardware addresses once more.</p>`;
      return `<p>On the laptop, run this:</p>${block('tcpdump -e -n -c 2 icmp')}<p>In each line, the first hardware address is the sender's. Which host shows the same one after <code>link/ether</code>?</p>`;
    },
    answer: `<p>The scanner sends them. It shows the hardware address that the frames come from. On the scanner:</p>${block('ip link set eth0 down')}`,
    passed: 'The scanner sent the pings. It wrote a false IP address into its packets, but its frames still had the scanner\'s hardware address.',
  },
});
