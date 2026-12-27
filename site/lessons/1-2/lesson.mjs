// Lesson 1.2, Ask for a reply with ping. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { EXAMPLE, machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'first-network-2',
  name: 'Lesson 1.2',
  machine,
  right: 'B',
  example: {
    network: EXAMPLE, hosts: ['pc-a', 'pc-b'], host: 'pc-a', command: 'ping -c 3 10.0.1.20',
    ran: /64 bytes from 10\.0\.1\.20: icmp_seq=/,
    chips: ['ping 10.0.1.20', 'ping -c 1 10.0.1.99', 'man ping'],
  },
  fix: {
    network: ['first-wrong-address', 'the network to fix', 'camera-wrong-address'], hosts: ['laptop', 'printer', 'camera'],
    chips: ['ping -c 1 10.0.3.20', 'ping -c 1 10.0.3.30', 'ip addr'],
    checks: ['laptop-reaches-printer', 'laptop-reaches-camera', 'camera-has-address', 'laptop-address-unchanged', 'printer-address-unchanged'],
    hintChecks: ['camera-address-has-no-24'],
    notYet: 'Not fixed yet: not every host has the address in the picture and replies.',
    hint(ok) {
      if (!ok['laptop-address-unchanged'] || !ok['printer-address-unchanged']) return '<p>A host that was right has a different address now. Choose <strong>Reset network</strong>. Then change only the host that does not reply.</p>';
      if (!ok['laptop-reaches-camera'] && ok['camera-address-has-no-24']) return '<p>The camera has the address, but without <code>/24</code>: it shows <code>10.0.3.30/32</code>. Run your command again with <code>/24</code> straight after the address.</p>';
      if (!ok['laptop-reaches-camera'] && !ok['camera-has-address'] && ok['laptop-reaches-printer']) return `<p>On the laptop, run these two, one after the other:</p>${block('ping -c 1 10.0.3.20\nping -c 1 10.0.3.30')}<p>Which one prints no line that begins with <em>64 bytes from</em>? Compare that host's address with the picture.</p>`;
      return '<p>Two things must be true: each host has the address in the picture, and each address replies to the laptop. Check them in that order. <strong>Reset network</strong> brings back the start.</p>';
    },
    answer: `<p>The camera does not reply. It has <code>10.0.3.3</code> and should have <code>10.0.3.30</code>. On the camera:</p>${block('ip addr add 10.0.3.30/24 dev eth0')}<p>The old address can stay. To take it away:</p>${block('ip addr del 10.0.3.3/24 dev eth0')}`,
    passed: 'The camera has the address in the picture, so it replies. It had <code>10.0.3.3</code>: the last digit was missing.',
  },
});
