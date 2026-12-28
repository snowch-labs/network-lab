// Lesson 2.5, Two hosts with one address. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'ethernet-arp-5',
  name: 'Lesson 2.5',
  machine,
  right: 'B',
  example: {
    network: ['frames-two-owners', 'the network of the example', 'pc-c-same-address'], hosts: ['pc-a', 'pc-b', 'pc-c'], host: 'pc-a',
    command: 'tcpdump -n -c 3 arp',
    ran: / ARP, Request who-has 10\.0\.1\.20 [^\n]*\n\S+ ARP, Reply 10\.0\.1\.20 [^\n]*\n\S+ ARP, Reply 10\.0\.1\.20 /,
    chips: ['ip neigh', 'ip link', 'tcpdump -e -n -c 5 arp or icmp'],
  },
  fix: {
    network: ['frames-shared-address', 'the network to fix', 'scanner-has-printer-address'], hosts: ['laptop', 'printer', 'camera', 'scanner'],
    chips: ['tcpdump -n -c 3 arp', 'ip link', 'ip addr'],
    checks: ['scanner-not-the-printer', 'scanner-has-address', 'laptop-reaches-printer', 'laptop-reaches-scanner', 'laptop-address-unchanged', 'printer-address-unchanged', 'camera-address-unchanged'],
    hintChecks: ['scanner-address-has-no-24', 'scanner-eth0-on'],
    notYet: 'Not fixed yet: not every host has the address in the picture, and only that one.',
    hint(ok) {
      if (['laptop', 'printer', 'camera'].some(host => !ok[`${host}-address-unchanged`])) return '<p>A host that was right has a different address now. Choose <strong>Reset network</strong>. The printer keeps its address: look for the other host that has it.</p>';
      if (!ok['scanner-eth0-on']) return `<p>The scanner's <code>eth0</code> is off, and it has to be on. Turn it on again:</p>${block('ip link set eth0 up')}<p>Then compare its addresses with the picture.</p>`;
      if (!ok['scanner-has-address'] && ok['scanner-address-has-no-24']) return '<p>The scanner has the address, but without <code>/24</code>: it shows <code>10.0.10.40/32</code>. Add it again with <code>/24</code> straight after the address.</p>';
      if (ok['scanner-not-the-printer'] && !ok['scanner-has-address']) return '<p>The printer has its address for itself now. The scanner still needs its own, the one in the picture.</p>';
      if (ok['scanner-has-address'] && !ok['scanner-not-the-printer']) return '<p>The scanner has its own address now, but it still has the printer\'s too. Take <code>10.0.10.20</code> away from it. The manual page <code>ip-address</code> says how, as in <a href="../2-1/">lesson 2.1</a>.</p>';
      if (ok['scanner-has-address']) return '<p>Every address is right now, but the laptop does not get every reply. Something else changed. Choose <strong>Reset network</strong>, and change only the host that has the printer\'s address.</p>';
      return `<p>The printer and another host both have <code>10.0.10.20</code>, so two hardware addresses can answer for it. The printer shows one of them. Run this on the camera and on the scanner. Which one has the other?</p>${block('ip link')}`;
    },
    answer: `<p>The scanner has the printer's address. On the scanner:</p>${block('ip addr del 10.0.10.20/24 dev eth0\nip addr add 10.0.10.40/24 dev eth0')}`,
    passed: 'One question, one answer: only the printer has <code>10.0.10.20</code> now, and the scanner has its own address.',
  },
});
