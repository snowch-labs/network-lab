// Lesson 3.1, The prefix says who is local. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'subnets-1',
  name: 'Lesson 3.1',
  machine,
  right: 'C',
  example: {
    network: ['first-loopback', 'the network of the example', 'pc-b-other-network'], hosts: ['pc-a', 'pc-b'], host: 'pc-a', command: 'ping -c 1 10.0.2.20',
    ran: /^ping: connect: Network is unreachable/,
    chips: ['ping -c 1 10.0.2.20', 'ping -c 1 10.0.1.10', 'ip addr'],
  },
  fix: {
    network: ['subnets-short-prefix', 'the network to fix', 'camera-prefix-24'], hosts: ['laptop', 'printer', 'camera'],
    chips: ['ping -c 1 10.2.9.30', 'ip addr'],
    checks: ['camera-has-prefix', 'laptop-reaches-camera', 'camera-reaches-printer', 'laptop-address-unchanged', 'printer-address-unchanged'],
    hintChecks: ['camera-still-24'],
    notYet: 'Not fixed yet: not every host has the address in the picture with the right prefix, or a ping gets no reply.',
    hint(ok, wrong) {
      if (['laptop', 'printer'].some(host => !ok[`${host}-address-unchanged`])) return '<p>The laptop or the printer has other addresses than before, and theirs were right. Choose <strong>Reset network</strong>. Then change only the host whose prefix is not <code>/16</code>.</p>';
      if (ok['camera-has-prefix']) return '<p>The camera has the right address and prefix now, but a ping still gets no reply. Something else changed. Choose <strong>Reset network</strong>, and change only the camera\'s prefix.</p>';
      if (ok['camera-still-24'] && wrong < 3) return `<p>On each of the three hosts, run this and look at the line that begins with <em>inet 10.2</em>. Which host has another number after the slash?</p>${block('ip addr')}`;
      if (ok['camera-still-24']) return '<p>The camera still has <code>10.2.9.30</code> with <code>/24</code>. With this prefix, only addresses that begin with 10.2.9 are local, and the laptop\'s does not. The camera needs <code>10.2.9.30</code> with <code>/16</code>.</p>';
      return `<p>The camera does not have <code>10.2.9.30</code> with <code>/24</code> any more, but it does not have it with <code>/16</code> on <code>eth0</code> yet. Run this on the camera, and compare. Without a number after the slash, Linux takes <code>/32</code>.</p>${block('ip addr')}`;
    },
    answer: `<p>The camera has <code>10.2.9.30/24</code> and should have <code>10.2.9.30/16</code>. On the camera:</p>${block('ip addr del 10.2.9.30/24 dev eth0\nip addr add 10.2.9.30/16 dev eth0')}`,
    passed: 'The camera compares two numbers now, like the other hosts. So the laptop is local for it, and it can reply.',
  },
});
