// Lesson 11.1, Read an IPv6 address. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'ipv6-1',
  name: 'Lesson 11.1',
  machine,
  right: 'C',
  example: {
    network: ['ip6-read-address', 'the network of the example'], hosts: ['printer', 'pc'], host: 'printer',
    command: 'ip -6 addr',
    ran: /^1: lo: [^]*\n    inet6 2001:db8:0:1::5:20\/64 scope global/,
    chips: ['ip -6 addr', 'ping -c 1 2001:0db8:0000:0001:0000:0000:0005:0020', 'ip addr add 2001:0db8:0000:0001:0000:0000:0000:0033/64 dev eth0', 'ping -c 1 2001:db8::1::5:20'],
  },
  fix: {
    network: ['ip6-wrong-place', 'the network to fix', 'wrong-place'], hosts: ['server', 'pc'],
    chips: ['ip -6 addr', 'ping -c 1 2001:0db8:0007:0001:0000:0000:0003:0080'],
    checks: ['pc-reaches-server', 'server-has-the-address', 'prefix-is-64', 'server-has-one-address', 'pc-has-its-address', 'server-is-on'],
    hintChecks: ['wrong-address-gone'],
    notYet: "Not fixed yet: the server does not have the address on its label, or has another one beside it.",
    hint(ok, wrong) {
      if (!ok['pc-has-its-address'] || !ok['server-is-on']) return `<p>Something changed that was right: the addresses of the pc, or the server's <em>eth0</em>, which is off now. So ${RESET}, and change only the address of the server.</p>`;
      if (ok['server-has-the-address'] && !ok['prefix-is-64']) return `<p>The server has the right address, but not with the prefix <code>/64</code> that this network has. Take the address away with the prefix that <em>ip -6 addr</em> shows, and add it with <code>/64</code>.</p>`;
      if (ok['server-has-the-address'] && !ok['wrong-address-gone']) return `<p>The server has the address on the label now, and the wrong one too. Take the wrong one away. Its two colons stand at the end.</p>`;
      if (ok['server-has-the-address'] && !ok['server-has-one-address']) return `<p>The server has the address on the label now, and one more that nobody asked for. Look with <em>ip -6 addr</em>, and take that one away.</p>`;
      if (ok['server-has-the-address']) return `<p>The server has the address on the label, and the pc still gets no reply. So ${RESET}, and change only the address of the server.</p>`;
      if (ok['wrong-address-gone']) return `<p>The wrong address is gone, but the server does not have the one on the label yet. Write all eight groups first, without the zeros at the front of each. Then put the two colons in place of the groups that are 0.</p>`;
      return wrong < 3
        ? `<p>The server's address has six groups, so its two colons stand for two groups of zeros. Where are the two groups of zeros on the label: before the group with the 3, or after it?</p>`
        : `<p>On the label, the two groups of zeros stand before <em>0003</em>. In the server's address the two colons stand after the 3. They have to stand before it.</p>`;
    },
    answer: `<p>The two colons stand for the wrong groups. On the server:</p>
<pre class="code-block code-form">ip addr del 2001:db8:7:1:3::80/64 dev eth0</pre><pre class="code-block code-form">ip addr add 2001:db8:7:1::3:80/64 dev eth0</pre>`,
    passed: "The server has the address on its label, written the short way.",
  },
});
