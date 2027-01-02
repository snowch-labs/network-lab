// Lesson 1.4, A link that is down. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { EXAMPLE_CABLE_OUT, machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'first-network-4',
  name: 'Lesson 1.4',
  machine,
  right: 'C',
  example: {
    network: EXAMPLE_CABLE_OUT, hosts: ['pc-a', 'pc-b'], host: 'pc-a', command: 'ip addr', wide: true,
    ran: /NO-CARRIER[^]*inet 10\.0\.1\.10\/24/,
    chips: ['ip link', 'ip addr', 'ping -c 1 10.0.1.20', 'man ip-link'],
    // What happened shows eth0's first lines, up to its address, and marks the word that it explains.
    explain: [{into: '[data-your-run]', pick: text => text.match(/^2: eth0@.*\n(?:.*\n)*? +inet 10\.0\.1\.10\/24 .*$/m)?.[0], mark: [/NO-CARRIER/]}],
  },
  fix: {
    network: ['first-link-off', 'the network to fix', 'printer-eth0-off'], hosts: ['laptop', 'printer'],
    chips: ['ping -c 1 10.0.5.20', 'ip link', 'ip addr'],
    checks: ['laptop-reaches-printer', 'printer-eth0-on', 'laptop-eth0-on', 'laptop-address-unchanged', 'printer-address-unchanged'],
    notYet: 'Not fixed yet: the laptop gets no reply from the printer, or something else changed.',
    hint(ok) {
      if (!ok['laptop-address-unchanged'] || !ok['printer-address-unchanged']) return '<p>An address changed, and both were right. Choose <strong>Reset network</strong>. The fault is in the words between <code>&lt;</code> and <code>&gt;</code>.</p>';
      if (!ok['laptop-eth0-on']) return `<p>The laptop's <code>eth0</code> is off now, and it was on at the start. On the laptop, run this:</p>${block('ip link set eth0 up')}<p>Then look at the printer's interfaces.</p>`;
      if (!ok['printer-eth0-on']) return `<p>Run this on the laptop, and then on the printer:</p>${block('ip link')}<p>At which end does <code>eth0</code> have no <code>UP</code> between <code>&lt;</code> and <code>&gt;</code>?</p>`;
      return '<p>On each host, <code>eth0</code> needs <code>UP</code> between <code>&lt;</code> and <code>&gt;</code>, and the address in the picture. Look at both ends. <strong>Reset network</strong> brings back the start.</p>';
    },
    answer: `<p>The printer shows <code>eth0</code> without <code>UP</code>. Turn it on there:</p>${block('ip link set eth0 up')}`,
    passed: 'The printer had its address all along. Now its <code>eth0</code> is on, so it can use it.',
  },
});
