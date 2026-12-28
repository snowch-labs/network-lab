// Lesson 3.2, Smaller subnets. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'subnets-2',
  name: 'Lesson 3.2',
  machine,
  right: 'B',
  example: {
    network: ['subnets-small-networks', 'the network of the example', 'prefix-26'], hosts: ['pc-a', 'pc-b', 'pc-c'], host: 'pc-a',
    command: 'ping -c 1 10.0.1.60\nping -c 1 10.0.1.70',
    ran: /64 bytes from 10\.0\.1\.60: [^]*\nping: connect: Network is unreachable/,
    chips: ['ping -c 1 10.0.1.10', 'ping -c 1 10.0.1.50', 'ip addr'],
  },
  fix: {
    network: ['subnets-wrong-half', 'the network to fix', 'printer-outside'], hosts: ['laptop', 'printer', 'camera'],
    chips: ['ping -c 1 10.0.12.10', 'ping -c 1 10.0.12.120', 'ip addr'],
    checks: ['printer-in-network', 'printer-address-is-free', 'printer-reaches-laptop', 'printer-reaches-camera', 'laptop-address-unchanged', 'camera-address-unchanged'],
    hintChecks: ['printer-number-is-right', 'printer-still-outside'],
    notYet: 'Not fixed yet: not every host has an address of its own in the network, or one cannot reach the others.',
    hint(ok) {
      if (['laptop', 'camera'].some(host => !ok[`${host}-address-unchanged`])) return '<p>The laptop or the camera has other addresses than before, and theirs were inside the network. Choose <strong>Reset network</strong>. Then change only the host whose address is outside.</p>';
      if (!ok['printer-address-is-free']) return '<p>The printer has an address now that the laptop or the camera has too. Take it away, and choose one that no host in the picture has.</p>';
      if (ok['printer-in-network']) return '<p>The printer has an address in the network now, but it does not reach both of the others. Something else changed. Choose <strong>Reset network</strong>, and change only the printer\'s address.</p>';
      if (ok['printer-number-is-right']) return '<p>The printer\'s new address is in the network, but its prefix is not <code>/25</code>. Take it away, and add it again with <code>/25</code> straight after the address.</p>';
      if (ok['printer-still-outside']) return '<p>A <code>/25</code> leaves 7 bits for hosts, and that makes 128 addresses. The first one here is <code>10.0.12.0</code>, so what is the last? One host in the picture has a higher number.</p>';
      return '<p>The printer does not have <code>10.0.12.130</code> any more, but it has no address for a host in <code>10.0.12.0/25</code> yet. The network goes from 10.0.12.0 to 10.0.12.127. Leave out these two, and choose one between them that no other host has.</p>';
    },
    answer: `<p>A <code>/25</code> has 128 addresses, so <code>10.0.12.0/25</code> ends at 10.0.12.127. The printer has <code>10.0.12.130</code>. Give it a free one, for example <code>10.0.12.20</code>. On the printer:</p>${block('ip addr del 10.0.12.130/25 dev eth0\nip addr add 10.0.12.20/25 dev eth0')}`,
    passed: 'The network <code>10.0.12.0/25</code> ends at <code>10.0.12.127</code>, and all three hosts are inside it now.',
  },
});
