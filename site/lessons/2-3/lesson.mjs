// Lesson 2.3, ARP asks who has an address. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { EXAMPLE_PINGS, machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'ethernet-arp-3',
  name: 'Lesson 2.3',
  machine,
  right: 'C',
  example: {
    network: EXAMPLE_PINGS, hosts: ['pc-b', 'pc-a'], host: 'pc-b', command: 'tcpdump -e -n -c 1 arp',
    ran: / > ff:ff:ff:ff:ff:ff, ethertype ARP [^\n]*: Request who-has 10\.0\.1\.20 tell 10\.0\.1\.10/,
    chips: ['ip neigh', 'tcpdump -e -n -c 2 arp', 'man ip-neighbour'],
  },
  fix: {
    network: ['frames-old-card', 'the network to fix', 'laptop-old-entry'], hosts: ['laptop', 'printer'],
    chips: ['ping -c 1 10.0.8.20', 'ip neigh', 'ip link'],
    checks: ['laptop-reaches-printer', 'laptop-address-unchanged', 'printer-address-unchanged'],
    hintChecks: ['laptop-old-entry-there'],
    notYet: 'Not fixed yet: the laptop does not get a reply from the printer, or an address changed.',
    hint(ok) {
      if (!ok['laptop-address-unchanged'] || !ok['printer-address-unchanged']) return '<p>An IP address changed, and both were right. Choose <strong>Reset network</strong>. The fault is in a hardware address.</p>';
      if (ok['laptop-old-entry-there']) return `<p>The laptop still has the old entry. Run this on the laptop, and look for the line that ends in <code>PERMANENT</code>:</p>${block('ip neigh')}<p>Which IP address is it for? That is the entry to take away, on the laptop.</p>`;
      return '<p>The old entry is gone, but there is still no reply. Something else changed. Choose <strong>Reset network</strong>, and take away only that entry.</p>';
    },
    answer: `<p>The laptop has an entry with the old card's address, written by hand. On the laptop:</p>${block('ip neigh del 10.0.8.20 dev eth0')}`,
    passed: 'The laptop has the new card\'s hardware address now, so its pings reach the printer. An entry that somebody wrote by hand never changes by itself.',
  },
});
