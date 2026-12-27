// Lesson 1.3, Loopback stays inside the host. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { EXAMPLE_CABLE_OUT, machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'first-network-3',
  name: 'Lesson 1.3',
  machine,
  right: 'B',
  example: {
    network: EXAMPLE_CABLE_OUT, hosts: ['pc-a', 'pc-b'], host: 'pc-a', command: 'ping -c 3 127.0.0.1',
    ran: /3 received/,
    chips: ['ping -c 1 10.0.1.20', 'ping -c 1 10.0.1.10', 'ping -c 1 localhost'],
  },
  fix: {
    network: ['first-loopback-off', 'the network to fix', 'server-loopback-off'], hosts: ['laptop', 'server'],
    chips: ['ping -c 1 127.0.0.1', 'ping -c 1 10.0.4.20', 'ip addr'],
    checks: ['server-reaches-itself', 'server-loopback-on', 'laptop-reaches-server'],
    notYet: 'Not fixed yet: the server does not reach itself, or the laptop does not reach the server.',
    hint(ok) {
      if (!ok['laptop-reaches-server']) return '<p>The laptop reached the server before, and now it does not. Choose <strong>Reset network</strong>, and turn on only the interface that is off.</p>';
      if (!ok['server-loopback-on']) return `<p>On the server, run this, and read the first line of <code>lo</code> and of <code>eth0</code>:</p>${block('ip addr')}<p>Which one has no <code>UP</code> between <code>&lt;</code> and <code>&gt;</code>?</p>`;
      return '<p>The address <code>127.0.0.1</code> belongs on the interface <code>lo</code>, on the server. Look at <code>lo</code> there. <strong>Reset network</strong> brings back the start.</p>';
    },
    answer: `<p>On the server, <code>lo</code> has no <code>UP</code>, so it is off. Turn it on:</p>${block('ip link set lo up')}`,
    passed: 'The server can reach itself again. Its <code>lo</code> now says <code>UNKNOWN</code> after the word state, which is normal: loopback has no cable to watch.',
  },
});
