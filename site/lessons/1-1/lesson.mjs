// Lesson 1.1, A host and its addresses. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { EXAMPLE, machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'first-network-1',
  name: 'Lesson 1.1',
  machine,
  right: 'B',
  example: {
    network: EXAMPLE, hosts: ['pc-a', 'pc-b'], host: 'pc-a', command: 'ip addr', wide: true,
    ran: /inet 127\.0\.0\.1\/8[^]*inet 10\.0\.1\.10\/24/,
    chips: ['ip addr', 'ip addr show dev eth0', 'man ip-address'],
    // What happened picks out the four lines that it explains: each interface's first line, and its address.
    explain: [{into: '[data-your-run]', look: [/^1: lo: /, /^ +inet 127\.0\.0\.1\/8 /, /^2: eth0@/, /^ +inet 10\.0\.1\.10\/24 /]}],
  },
  fix: {
    network: ['first-no-address', 'the network to fix', 'printer-no-address'], hosts: ['laptop', 'printer'],
    chips: ['ip addr', 'ip addr show dev eth0'],
    checks: ['printer-has-address', 'laptop-address-unchanged', 'laptop-reaches-printer'],
    hintChecks: ['printer-address-has-no-24'],
    notYet: 'Not fixed yet: the printer does not have the address 10.0.2.20/24 on eth0, or something else changed.',
    hint(ok) {
      if (!ok['laptop-address-unchanged']) return "<p>The laptop's address changed, and it was right before. Choose <strong>Reset network</strong>, then choose the tab <strong>printer</strong> before you run the command.</p>";
      if (!ok['printer-has-address'] && ok['printer-address-has-no-24']) return '<p>The address is there, but without <code>/24</code>: the printer shows <code>10.0.2.20/32</code>. Run your command again with <code>/24</code> straight after the address, with no space.</p>';
      return `<p>On the printer, run this and look under <code>eth0</code>:</p>${block('ip addr')}<p>The <code>inet</code> line there should show <code>10.0.2.20/24</code>. If it does not, compare each part of your command with the one above.</p>`;
    },
    answer: `<p>On the printer:</p>${block('ip addr add 10.0.2.20/24 dev eth0')}`,
    passed: 'The printer has its address, so the laptop can reach it. An address added this way lasts until the host restarts.',
  },
});
