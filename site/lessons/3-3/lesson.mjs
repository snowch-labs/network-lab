// Lesson 3.3, Network and broadcast addresses. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'subnets-3',
  name: 'Lesson 3.3',
  machine,
  right: 'B',
  example: {
    network: ['first-loopback', 'the network of the example', 'prefix-26'], hosts: ['pc-a', 'pc-b'], host: 'pc-a', command: 'ping -c 1 10.0.1.63',
    ran: /^ping: Do you want to ping broadcast\?/,
    chips: ['ping -c 1 10.0.1.62', 'ping -c 1 10.0.1.64', 'ip addr'],
  },
  fix: {
    network: ['subnets-last-address', 'the network to fix', 'printer-has-broadcast'], hosts: ['laptop', 'printer', 'camera'],
    chips: ['ping -c 1 10.0.13.95', 'ping -c 1 10.0.13.80', 'ip addr'],
    checks: ['printer-not-broadcast', 'printer-not-network-address', 'printer-in-network', 'printer-address-is-free', 'printer-reaches-laptop', 'printer-reaches-camera', 'laptop-address-unchanged', 'camera-address-unchanged'],
    hintChecks: ['printer-number-is-right'],
    notYet: 'Not fixed yet: not every host has an address of its own that is for hosts, or one cannot reach the others.',
    hint(ok, wrong) {
      if (['laptop', 'camera'].some(host => !ok[`${host}-address-unchanged`])) return '<p>The laptop or the camera has other addresses than before, and theirs were right. Choose <strong>Reset network</strong>. Then change only the host that has the first or the last address.</p>';
      if (!ok['printer-address-is-free']) return '<p>The printer has an address now that the laptop or the camera has too. Take it away, and choose one that no host in the picture has.</p>';
      if (!ok['printer-not-broadcast'] && ok['printer-in-network']) return '<p>The printer has a right address now, but it still has <code>10.0.13.95</code> too. Take that one away.</p>';
      if (!ok['printer-not-network-address'] && ok['printer-in-network']) return '<p>The printer has a right address now, but it still has <code>10.0.13.64</code> too, and that is the network address. Take that one away.</p>';
      if (!ok['printer-not-broadcast'] && wrong < 3) return '<p>A <code>/27</code> leaves 5 bits for hosts, and that makes 32 addresses. The first one here is <code>10.0.13.64</code>, so what is the last? One host has it.</p>';
      if (!ok['printer-not-broadcast']) return '<p>The last address of the network is <code>10.0.13.95</code>, and the printer has it. Take it away, and give the printer one from 10.0.13.65 to 10.0.13.94 that no other host has.</p>';
      if (ok['printer-in-network']) return '<p>The printer has a right address now, but it does not reach both of the others. Something else changed. Choose <strong>Reset network</strong>, and change only the printer\'s address.</p>';
      if (ok['printer-number-is-right']) return '<p>The printer\'s new address is right, but its prefix is not <code>/27</code>. Take it away, and add it again with <code>/27</code> straight after the address.</p>';
      return '<p>The printer does not have <code>10.0.13.95</code> any more, but it has no address for a host in this network yet. Choose one from 10.0.13.65 to 10.0.13.94 that no other host has, and add it with <code>/27</code>.</p>';
    },
    answer: `<p>A <code>/27</code> has 32 addresses, so <code>10.0.13.64/27</code> ends at 10.0.13.95. The printer has this last one. Give it a free one, for example <code>10.0.13.90</code>. On the printer:</p>${block('ip addr del 10.0.13.95/27 dev eth0\nip addr add 10.0.13.90/27 dev eth0')}`,
    passed: 'The printer had <code>10.0.13.95</code>, the broadcast address of <code>10.0.13.64/27</code>. Now it has one that is for a host, so the others can ping it.',
  },
});
