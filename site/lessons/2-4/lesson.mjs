// Lesson 2.4, Watching a ping in tcpdump. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { EXAMPLE_PINGS, machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'ethernet-arp-4',
  name: 'Lesson 2.4',
  machine,
  right: 'A',
  example: {
    network: EXAMPLE_PINGS, hosts: ['pc-a', 'pc-b'], host: 'pc-a', command: 'tcpdump -n -c 4 arp or icmp',
    ran: / ARP, Request who-has 10\.0\.1\.20 [^\n]*\n\S+ ARP, Reply 10\.0\.1\.20 [^\n]*\n[^\n]*ICMP echo request[^\n]*\n[^\n]*ICMP echo reply/,
    chips: ['tcpdump -n -c 4 arp or icmp', 'tcpdump -e -n -c 4 arp or icmp', 'ip neigh'],
  },
  fix: {
    network: ['frames-lost-replies', 'the network to fix', 'printer-wrong-entry'], hosts: ['laptop', 'printer', 'camera'],
    chips: ['tcpdump -n -c 4 icmp', 'tcpdump -e -n -c 2 icmp', 'ip link', 'ping -c 1 10.0.9.20'],
    checks: ['laptop-reaches-printer', 'laptop-address-unchanged', 'printer-address-unchanged', 'camera-address-unchanged'],
    hintChecks: ['printer-entry-by-hand'],
    notYet: 'Not fixed yet: the laptop does not get a reply from the printer, or an address changed.',
    hint(ok, wrong) {
      if (['laptop', 'printer', 'camera'].some(host => !ok[`${host}-address-unchanged`])) return '<p>An IP address changed, and all three were right. Choose <strong>Reset network</strong>. The fault is in a hardware address.</p>';
      if (ok['printer-entry-by-hand'] && wrong < 3) return `<p>On the printer, run this:</p>${block('tcpdump -e -n -c 2 icmp')}<p>The request comes from one hardware address. Does the reply go back to the same one?</p>`;
      if (ok['printer-entry-by-hand']) return `<p>The printer sends its replies to a hardware address that is not the laptop's. So look at the printer's own list:</p>${block('ip neigh')}<p>Which entry has the wrong hardware address? <a href="../2-3/">Lesson 2.3</a> has the command that takes an entry away.</p>`;
      return '<p>The printer\'s entry has changed, but there is still no reply. Choose <strong>Reset network</strong>, and take away only the entry that is wrong.</p>';
    },
    answer: `<p>The requests arrive, and the printer replies, but to the camera's hardware address. The printer has a wrong entry for <code>10.0.9.10</code>. On the printer:</p>${block('ip neigh del 10.0.9.10 dev eth0')}`,
    passed: 'The printer had the camera\'s hardware address for the laptop, so the camera got the replies. tcpdump on both hosts showed where they went.',
  },
});
