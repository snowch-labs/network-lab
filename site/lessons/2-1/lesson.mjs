// Lesson 2.1, Find an answer in the manual. The steps and the hosts are in lesson-form.mjs, and the
// pages of the manual in manuals.mjs. The page never names the command to find before the answer.
import { mountLesson } from '../../lesson-form.mjs';
import { EXAMPLE, machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'ethernet-arp-1',
  name: 'Lesson 2.1',
  machine,
  right: 'B',
  example: {
    network: EXAMPLE, hosts: ['pc-a', 'pc-b'], host: 'pc-a', command: 'ping -q -c 3 10.0.1.20',
    ran: /^PING 10\.0\.1\.20 (?![^]*icmp_seq)[^]*3 packets transmitted, [1-3] received/,
    chips: ['ping -q -c 3 10.0.1.20', 'ping -c 3 10.0.1.20', 'man ping'],
  },
  fix: {
    network: ['frames-old-address', 'the network to fix', 'printer-keeps-old-address'], hosts: ['laptop', 'printer'],
    chips: ['ip addr', 'man ip-address'],
    checks: ['printer-old-address-gone', 'printer-keeps-right-address', 'laptop-address-unchanged', 'laptop-reaches-printer'],
    notYet: 'Not fixed yet: the printer does not have just the one address that it should have.',
    hint(ok, wrong) {
      if (!ok['laptop-address-unchanged']) return '<p>The laptop\'s address changed, and it was right. Choose <strong>Reset network</strong>, then choose the tab <strong>printer</strong> before you run the command.</p>';
      if (!ok['printer-keeps-right-address']) return '<p>The printer has lost <code>10.0.6.20/24</code>, the address that it should keep. Choose <strong>Reset network</strong>, and take away only <code>10.0.6.77</code>.</p>';
      if (ok['printer-old-address-gone']) return '<p>The printer has the right address, but the laptop gets no reply from it. Something else changed. Choose <strong>Reset network</strong>, and take away only <code>10.0.6.77</code>.</p>';
      if (wrong < 3) return '<p>The printer still has <code>10.0.6.77</code>. The manual does not use the words <em>take away</em>. Search the page for <code>delete</code>, and look for a line that begins with <em>ip address</em>.</p>';
      return '<p>The printer still has <code>10.0.6.77</code>. SYNOPSIS has a line with <code>del</code> in it. In place of <code>IFADDR</code>, write the address with its <code>/24</code>, and in place of <code>IFNAME</code> the interface, <code>eth0</code>.</p>';
    },
    answer: `<p>SYNOPSIS has this line:</p>${block('ip address del IFADDR dev IFNAME [ mngtmpaddr ]')}<p>The part in brackets can go. On the printer:</p>${block('ip addr del 10.0.6.77/24 dev eth0')}`,
    passed: 'The printer has one address, and you found the command yourself. The rest of what <strong>ip addr</strong> can do is on the same page.',
  },
});
