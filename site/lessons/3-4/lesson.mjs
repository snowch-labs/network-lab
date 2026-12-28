// Lesson 3.4, Same subnet, or through a router? The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'subnets-4',
  name: 'Lesson 3.4',
  machine,
  right: 'B',
  example: {
    network: ['two-lans', 'the network of the example', 'pc-a-pings'], hosts: ['pc-a', 'router', 'pc-b'], host: 'pc-a', command: 'tcpdump -n -c 1 arp',
    ran: / ARP, Request who-has 10\.0\.1\.1 tell 10\.0\.1\.10/,
    chips: ['tcpdump -e -n -c 2 icmp', 'ip link', 'ping -c 1 10.0.2.10'],
  },
  fix: {
    network: ['subnets-looks-local', 'the network to fix', 'laptop-prefix-16'], hosts: ['laptop', 'printer', 'router', 'server'],
    chips: ['ping -c 1 10.3.2.30', 'ip addr'],
    checks: ['laptop-has-prefix', 'laptop-wrong-prefix-gone', 'laptop-reaches-server', 'laptop-reaches-printer', 'printer-address-unchanged', 'router-addresses-unchanged', 'server-address-unchanged'],
    hintChecks: ['laptop-knows-router', 'laptop-has-one'],
    notYet: 'Not fixed yet: the laptop does not have its address with the right prefix alone, or a ping gets no reply.',
    hint(ok, wrong) {
      if (!ok['printer-address-unchanged'] || !ok['router-addresses-unchanged'] || !ok['server-address-unchanged']) return '<p>The addresses changed on the printer, the router or the server, and all of them were right. Choose <strong>Reset network</strong>, and change only the laptop.</p>';
      if (!ok['laptop-knows-router']) return '<p>The laptop has forgotten the router. That happens when it has no address for a moment, or when its <code>eth0</code> is turned off. Choose <strong>Reset network</strong>. Then add the right address first, and take the wrong one away after that.</p>';
      if (ok['laptop-has-prefix'] && !ok['laptop-wrong-prefix-gone']) return '<p>The laptop has the right address now, but it still has the one with <code>/16</code> too. So it still treats the server as local. Take <code>10.3.1.10/16</code> away.</p>';
      if (ok['laptop-has-prefix'] && !ok['laptop-has-one']) return `<p>The laptop has the right address now, and another one as well. The other one can still make the server look local. Run this on the laptop, and take the other address away.</p>${block('ip addr')}`;
      if (ok['laptop-has-prefix']) return '<p>The laptop\'s address and prefix are right now. Something else changed. Choose <strong>Reset network</strong>, and change only the laptop\'s prefix.</p>';
      if (!ok['laptop-wrong-prefix-gone'] && wrong < 3) return `<p>The laptop asks its own network who has <code>10.3.2.30</code>, and nobody there answers. That shows that it treats the server as local. Which number after the slash makes it do that? Compare the laptop and the printer:</p>${block('ip addr')}`;
      if (!ok['laptop-wrong-prefix-gone']) return '<p>The laptop has <code>/16</code>, so every address that begins with 10.3 is local for it, the server\'s too. It needs <code>/24</code>, like the printer.</p>';
      return `<p>The laptop does not have <code>10.3.1.10</code> with <code>/16</code> any more, but it does not have it with <code>/24</code> on <code>eth0</code> yet. Run this on the laptop, and compare it with the picture and with the printer's prefix.</p>${block('ip addr')}`;
    },
    answer: `<p>The laptop has <code>10.3.1.10/16</code>, so <code>10.3.2.30</code> looks local. On the laptop:</p>${block('ip addr add 10.3.1.10/24 dev eth0\nip addr del 10.3.1.10/16 dev eth0')}`,
    passed: 'With <code>/24</code>, the server is not local for the laptop any more. So the laptop sends to the router, and the router passes it on.',
  },
});
